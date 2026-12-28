/** 发送到 DeepSeek：共享菜单状态、工作区列表、直发设置与新对话草稿。 */
import {
  autoSendFormat, buildSendMessage, normalizeSendSettings, resolveSendFormat, resolveSendTarget,
  sendFormatOf, stripCommentCallouts,
} from '../../shared/send.js';
import { deriveTitle, normalizeTitleMode, stripTitleLine } from '../reader/title-line.js';
import { appendSessionDraft, createWorkspaceDraft } from '../dsh/workspace-drop.js';
import { React } from '../react.js';
import { isAbortError } from '../utils.js';
import {
  attachmentAvailable, deepSeekAvailable, openWorkspaceWithAttachment, readWorkspaces,
  startDeepSeekSession, subscribeWorkspaces,
} from './api.js';

/** 订阅 DSH 工作区；服务晚于面板挂载时自动补订阅。 */
function useDeepSeekWorkspaces() {
  const [state, setState] = React.useState(readWorkspaces);
  React.useEffect(() => {
    let alive = true;
    let unsubscribe = null;
    let retry = null;
    const update = () => {
      if (alive) setState(readWorkspaces());
    };
    let attempts = 0;
    const connect = () => {
      if (!alive) return;
      unsubscribe = subscribeWorkspaces(update);
      if (unsubscribe) {
        update();
        return;
      }
      // 旧 DSH 没有 workspaces 服务：有限重试，避免面板长期空转重渲染。
      if (attempts++ >= 10) return;
      retry = setTimeout(connect, 1200);
    };
    connect();
    return () => {
      alive = false;
      if (unsubscribe) unsubscribe();
      if (retry) clearTimeout(retry);
    };
  }, []);
  return state;
}

function messageOf(full, format, titleMode) {
  const mode = normalizeTitleMode(titleMode);
  const raw = full && typeof full.body === 'string' ? full.body : '';
  // 评论 callout 不是便签内文；全文、附件与自动计字都只处理真正的正文。
  const body = stripCommentCallouts(raw, mode);
  const title = mode === 'filename'
    ? (full && (full.title || full.name)) || ''
    : (deriveTitle(body, mode) || (full && (full.title || full.name)) || '');
  const rest = mode === 'filename' ? body : stripTitleLine(body, mode);
  return buildSendMessage({ format: format, path: full && full.path, title: title, body: rest });
}

const SEND_ERROR_KEYS = {
  'send.empty': 'send.empty',
  'send.unavailable': 'send.unavailable',
  'send.noWorkspace': 'send.noWorkspace',
  'send.attachmentUnavailable': 'send.attachmentUnavailable',
  'send.sessionUnavailable': 'send.sessionUnavailable',
};

function localizedSendError(error, t) {
  const code = error instanceof Error ? error.message : '';
  const key = SEND_ERROR_KEYS[code];
  return key ? new Error(t(key)) : error;
}

/**
 * @param {object} options - tRef、aliveRef、request、pushErrorToast、currentSettings、titleMode。
 * @returns 发送入口、共享菜单状态与 DSH 工作区快照。
 */
function useDeepSeekSend(options) {
  const { aliveRef, currentSettings, pushErrorToast, request, tRef, titleMode } = options;
  const workspaces = useDeepSeekWorkspaces();
  const [menu, setMenu] = React.useState(null);
  const [sending, setSending] = React.useState(false);
  const busyRef = React.useRef(false);
  const settingsRef = React.useRef(currentSettings);
  const titleModeRef = React.useRef(titleMode);
  const workspacesRef = React.useRef(workspaces);
  settingsRef.current = currentSettings;
  titleModeRef.current = titleMode;
  workspacesRef.current = workspaces;

  function fail(error) {
    if (!aliveRef.current || isAbortError(error)) return;
    pushErrorToast(error instanceof Error ? error : new Error(String(error)));
  }

  function outgoingOf(full, format, modifiers, attachmentOnly) {
    const text = messageOf(full, 'text', titleModeRef.current);
    const mode = resolveSendFormat(format, {
      ...(modifiers && typeof modifiers === 'object' ? modifiers : {}),
      autoFormat: autoSendFormat(text),
    });
    return {
      mode,
      // Drag-and-drop attachment mode inserts the file only; button/menu sends keep the title.
      prompt: mode === 'document' ? (attachmentOnly ? '' : messageOf(full, 'document', titleModeRef.current)) : text,
    };
  }

  async function readAttachment(note, full) {
    if (!attachmentAvailable()) throw new Error('send.attachmentUnavailable');
    const raw = await request('noteFile', { path: note.path });
    if (!raw || typeof raw.text !== 'string') throw new Error('send.attachmentUnavailable');
    if (typeof File !== 'function') throw new Error('send.attachmentUnavailable');
    const name = typeof raw.name === 'string' && raw.name !== ''
      ? raw.name : `${(full && (full.title || full.name)) || note.title || note.name || 'note'}.md`;
    return new File([stripCommentCallouts(raw.text, titleModeRef.current)], name, { type: 'text/markdown' });
  }

  async function sendNow(note, workspace, format, modifiers, options) {
    if (!note || !note.path || busyRef.current) return;
    busyRef.current = true;
    setSending(true);
    try {
      const full = await request('note', { path: note.path });
      const { mode, prompt } = outgoingOf(full, format, modifiers, options?.attachmentOnly === true);
      if (mode === 'document') {
        if (!workspace || !workspace.workspaceId) throw new Error('send.noWorkspace');
        const file = await readAttachment(note, full);
        if (!await openWorkspaceWithAttachment(workspace.workspaceId, prompt, file)) {
          throw new Error('send.attachmentUnavailable');
        }
      } else {
        if (prompt.trim() === '') throw new Error('send.empty');
        if (!deepSeekAvailable() || !startDeepSeekSession(workspace && workspace.workspaceId, prompt)) {
          throw new Error('send.unavailable');
        }
      }
      if (aliveRef.current) setMenu(null);
    } catch (error) {
      fail(localizedSendError(error, tRef.current));
    } finally {
      busyRef.current = false;
      if (aliveRef.current) setSending(false);
    }
  }

  /** 供拖拽开始时预取自动形式的判定结果；不阻塞拖拽，也不改变任何草稿。 */
  async function prepareDragPlan(note) {
    if (!note || !note.path) return null;
    const format = normalizeSendSettings(settingsRef.current && settingsRef.current.deepseekSend).format;
    if (format !== 'auto') return { format: format };
    try {
      const full = await request('note', { path: note.path });
      return { format: format, autoFormat: autoSendFormat(messageOf(full, 'text', titleModeRef.current)) };
    } catch (error) {
      if (isAbortError(error)) throw error;
      return { format: format };
    }
  }

  /**
   * 拖到 DSH 左侧栏：项目文件夹 / 新会话按钮新建独立会话，已有会话则追加到它的草稿。
   * @param {object} note - 便签摘要。
   * @param {{ kind: string, workspaceId: string, sessionId?: string }} target - 已解析的侧栏投放目标。
   * @param {{ metaKey?: boolean, altKey?: boolean }} [modifiers] - 拖动中按住的修饰键。
   */
  async function sendToHostTarget(note, target, modifiers) {
    if (!note || !note.path || !target || busyRef.current) return;
    busyRef.current = true;
    try {
      const full = await request('note', { path: note.path });
      if (!aliveRef.current) return;
      const settings = normalizeSendSettings(settingsRef.current && settingsRef.current.deepseekSend);
      const { mode, prompt } = outgoingOf(full, settings.format, modifiers, true);
      if (mode === 'text' && prompt.trim() === '') throw new Error('send.empty');
      let file = null;
      if (mode === 'document') file = await readAttachment(note, full);
      if (target.kind === 'session') {
        await appendSessionDraft(target.sessionId, prompt, file);
      } else {
        if (!target.workspaceId) throw new Error('send.noWorkspace');
        await createWorkspaceDraft(target.workspaceId, prompt, file);
      }
    } catch (error) { fail(localizedSendError(error, tRef.current)); }
    finally { busyRef.current = false; }
  }

  function openMenu(note, anchor, modifiers, options) {
    if (!note || !note.path) return;
    const settings = normalizeSendSettings(settingsRef.current && settingsRef.current.deepseekSend);
    const format = modifiers && modifiers.metaKey ? 'document'
      : modifiers && modifiers.altKey ? 'text' : settings.format;
    setMenu({ note: note, anchor: anchor || null, format: format, attachmentOnly: options?.attachmentOnly === true });
  }

  async function sendTextNow(text, workspace) {
    const value = typeof text === 'string' ? text : '';
    if (value.trim() === '' || busyRef.current) return;
    busyRef.current = true;
    setSending(true);
    try {
      if (!deepSeekAvailable() || !startDeepSeekSession(workspace && workspace.workspaceId, value)) {
        throw new Error(tRef.current('send.unavailable'));
      }
      if (aliveRef.current) setMenu(null);
    } catch (error) {
      fail(error);
    } finally {
      busyRef.current = false;
      if (aliveRef.current) setSending(false);
    }
  }

  function openTextMenu(text, anchor) {
    if (typeof text !== 'string' || text.trim() === '') return;
    setMenu({ kind: 'text', text: text, anchor: anchor || null, format: 'text' });
  }

  /**
   * 所有发送入口都走这里：未勾选直发时打开共享菜单；勾选后按设置的工作区与形式直发。
   * @param {object} note - 便签摘要（至少含 path）。
   * @param {Element} [anchor] - 浮动菜单的定位锚点。
   * @param {{ metaKey?: boolean, altKey?: boolean }} [modifiers] - 拖动时按住的修饰键。
   * @param {{ attachmentOnly?: boolean }} [options] - 拖拽入口的附件只插入文件，不补标题文字。
   */
  function requestSend(note, anchor, modifiers, options) {
    if (!note || !note.path) return;
    const settings = normalizeSendSettings(settingsRef.current && settingsRef.current.deepseekSend);
    if (settings.skipMenu) {
      const snapshot = workspacesRef.current;
      const target = resolveSendTarget(snapshot.items, snapshot.primaryId, settings);
      sendNow(note, target, settings.format, modifiers, options);
      return;
    }
    openMenu(note, anchor, modifiers, options);
  }

  /**
   * 选中文字的发送入口：与便签入口共用同一个菜单与直发设置。
   * @param {string} text - 选中的文字。
   * @param {Element} [anchor] - 菜单定位锚点。
   */
  function requestSendText(text, anchor) {
    if (typeof text !== 'string' || text.trim() === '') return;
    const settings = normalizeSendSettings(settingsRef.current && settingsRef.current.deepseekSend);
    if (settings.skipMenu) {
      const snapshot = workspacesRef.current;
      const target = resolveSendTarget(snapshot.items, snapshot.primaryId, settings);
      sendTextNow(text, target);
      return;
    }
    openTextMenu(text, anchor);
  }

  function closeMenu() {
    if (sending) return;
    setMenu(null);
  }

  function chooseWorkspace(workspace) {
    if (!menu || sending) return;
    if (menu.kind === 'text') sendTextNow(menu.text, workspace || null);
    else sendNow(menu.note, workspace || null, menu.format, undefined, { attachmentOnly: menu.attachmentOnly === true });
  }

  function chooseFormat(format) {
    setMenu((current) => current ? Object.assign({}, current, { format: sendFormatOf(format) }) : current);
  }

  return {
    workspaces: workspaces,
    menu: menu,
    sending: sending,
    requestSend: requestSend,
    sendToHostTarget: sendToHostTarget,
    prepareDragPlan: prepareDragPlan,
    requestSendText: requestSendText,
    closeMenu: closeMenu,
    chooseWorkspace: chooseWorkspace,
    chooseFormat: chooseFormat,
  };
}

export { useDeepSeekSend, useDeepSeekWorkspaces, messageOf };
