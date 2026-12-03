/** DSH 对话入口：回答操作条里的保存按钮，以及会话「更多」菜单的整段保存。 */
import { SaveNoteIcon } from '../components/icons.js';
import { h } from '../react.js';
import { callRpc } from '../runtime.js';
import {
  answerCapture, findAnswerSource, sameAnswerSource, sessionExportCapture, transcriptCapture,
} from './capture-model.js';
import { queueDshCapture, useDshCaptureEnabled } from './capture-state.js';

function labelOf(props, key) {
  return props && typeof props.t === 'function' ? props.t(key) : key;
}

function labelOptions(t) {
  return { questionLabel: t('dsh.capture.questionLabel'), answerLabel: t('dsh.capture.answerLabel') };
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

/** 旧版回退：读取 DSH 自带导出，再剥掉详情、只保留问答。 */
async function readExportMarkdown(sessionId) {
  if (typeof globalThis.fetch !== 'function') return '';
  try {
    const response = await globalThis.fetch(sessionMarkdownUrl(sessionId), { credentials: 'same-origin' });
    if (!response.ok) return '';
    return await response.text();
  } catch (error) {
    return '';
  }
}

/** 新版 Host 直接读完整日志并折叠问答；旧版没有这个端点时返回 null。 */
async function readTranscript(sessionId) {
  try {
    const result = await callRpc('sessionTranscript', { sessionId });
    return result && Array.isArray(result.turns) ? result : null;
  } catch (error) {
    return null;
  }
}

/**
 * 整段会话保存：优先用 Host 折叠好的问答；旧版回退到 DSH 导出的问答重组。
 * @param {unknown} sessionId - 当前会话。
 * @param {{ t: Function, openPanel?: Function }} options - 文案与切面板回调。
 */
async function captureSession(sessionId, options) {
  const t = options.t;
  const common = {
    sessionId,
    fallbackTitle: t('dsh.capture.sessionFallback'),
    ...labelOptions(t),
  };
  const transcript = await readTranscript(sessionId);
  let capture = transcript ? transcriptCapture(transcript, common) : null;
  if (!capture || capture.body.trim() === '') {
    const markdown = await readExportMarkdown(sessionId);
    if (markdown !== '') {
      const fallback = sessionExportCapture(markdown, common);
      if (fallback.body.trim() !== '') capture = fallback;
    }
  }
  if (!capture || capture.body.trim() === '') throw new Error(t('dsh.capture.empty'));
  queueDshCapture(capture);
  if (options && typeof options.openPanel === 'function') options.openPanel();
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
    onClick: () => {
      const capture = answerCapture(source, {
        sessionId: props.sessionId,
        messageId: props.messageId,
        fallbackTitle: labelOf(props, 'dsh.capture.answerFallback'),
        questionLabel: labelOf(props, 'dsh.capture.questionLabel'),
        answerLabel: labelOf(props, 'dsh.capture.answerLabel'),
      });
      queueDshCapture(capture);
      if (typeof props.openPanel === 'function') props.openPanel();
    },
  }, h(SaveNoteIcon, { size: 15 }));
}

export { AnswerCaptureAction, captureSession, readExportMarkdown, readTranscript, sessionMarkdownUrl };
