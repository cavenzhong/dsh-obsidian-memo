/** DSH 对话内的两个入口：回答操作条与会话右上角，把内容送进便签面板。 */
import { SaveNoteIcon } from '../components/icons.js';
import { React, h } from '../react.js';
import { answerCapture, fallbackSessionMarkdown, findAnswerSource, sameAnswerSource, sessionCapture } from './capture-model.js';
import { queueDshCapture, useDshCaptureEnabled } from './capture-state.js';

function labelOf(props, key) {
  return props && typeof props.t === 'function' ? props.t(key) : key;
}

function sessionMarkdownUrl(sessionId) {
  const query = `sessionId=${encodeURIComponent(String(sessionId))}`;
  const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : 'http://localhost/';
  try {
    return new URL(`api/session.markdown?${query}`, base).toString();
  } catch (error) {
    return `api/session.markdown?${query}`;
  }
}

/** 优先使用 DSH 自带导出（含工具调用）；旧版或失败时回退到当前 Chat 快照。 */
async function readSessionMarkdown(sessionId, chat) {
  if (typeof globalThis.fetch !== 'function') return fallbackSessionMarkdown(chat);
  try {
    const response = await globalThis.fetch(sessionMarkdownUrl(sessionId), { credentials: 'same-origin' });
    if (!response.ok) return fallbackSessionMarkdown(chat);
    const text = await response.text();
    return text.trim() === '' ? fallbackSessionMarkdown(chat) : text;
  } catch (error) {
    return fallbackSessionMarkdown(chat);
  }
}

function openCapture(capture, openPanel) {
  if (!capture) return;
  queueDshCapture(capture);
  if (typeof openPanel === 'function') openPanel();
}

/** 已定稿助手回答旁的保存按钮；只显示在仍在加载窗口内的回答上。 */
function AnswerCaptureAction(props) {
  const enabled = useDshCaptureEnabled();
  const source = typeof props.useChat === 'function'
    ? props.useChat((chat) => findAnswerSource(chat, props.messageId), sameAnswerSource)
    : null;
  if (!enabled || !source) return null;
  const label = labelOf(props, 'dsh.capture.answer');
  return h('button', {
    type: 'button', className: 'SN_dshEntryBtn', title: label, 'aria-label': label,
    onClick: () => openCapture(answerCapture(source, {
      sessionId: props.sessionId,
      messageId: props.messageId,
      fallbackTitle: labelOf(props, 'dsh.capture.answerFallback'),
    }), props.openPanel),
  }, h(SaveNoteIcon, { size: 15 }));
}

/** 会话右上角入口：读取整段导出（或当前快照回退），排队后切到便签面板。 */
function SessionCaptureAction(props) {
  const enabled = useDshCaptureEnabled();
  const useChat = typeof props.useChat === 'function' ? props.useChat : null;
  const chat = useChat ? useChat((value) => value) : null;
  const chatRef = React.useRef(chat);
  chatRef.current = chat;
  const [busy, setBusy] = React.useState(false);
  const aliveRef = React.useRef(true);
  React.useEffect(() => () => { aliveRef.current = false; }, []);
  if (!enabled) return null;
  const label = labelOf(props, busy ? 'dsh.capture.busy' : 'dsh.capture.session');

  async function onClick() {
    if (busy) return;
    setBusy(true);
    const markdown = await readSessionMarkdown(props.sessionId, chatRef.current);
    if (!aliveRef.current) return;
    setBusy(false);
    openCapture(sessionCapture(markdown, {
      sessionId: props.sessionId,
      fallbackTitle: labelOf(props, 'dsh.capture.sessionFallback'),
    }), props.openPanel);
  }

  return h('button', {
    type: 'button', className: 'SN_dshHeaderBtn', title: label, 'aria-label': label,
    'aria-busy': busy ? 'true' : undefined, disabled: busy, onClick,
  }, h(SaveNoteIcon, { size: 16 }));
}

export { AnswerCaptureAction, SessionCaptureAction, readSessionMarkdown, sessionMarkdownUrl };
