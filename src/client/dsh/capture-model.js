/** DSH 对话 → 便签：把回答/整段会话整理成可保存的 Markdown 纯规则。 */
import { sanitizeNoteFileName } from '../../shared/filename.js';

const MAX_TITLE_CHARS = 60;

function asText(value) {
  return typeof value === 'string' ? value.replace(/\r\n?/g, '\n') : '';
}

/** 只保留助手回答的正文块，跳过 reasoning 与工具调用。 */
function assistantText(blocks) {
  if (!Array.isArray(blocks)) return '';
  return blocks
    .filter((block) => block && block.kind === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n\n')
    .trim();
}

/** 用户消息的可见文字；附件只留占位，避免把二进制带进便签。 */
function userText(content) {
  if (!Array.isArray(content)) return '';
  const parts = [];
  for (const block of content) {
    if (!block || typeof block !== 'object') continue;
    if (block.type === 'text' && typeof block.text === 'string' && block.text !== '') parts.push(block.text);
    else if (block.type === 'image') parts.push('[图片]');
    else if (block.type === 'file') {
      const name = block.attachment && typeof block.attachment.name === 'string' ? block.attachment.name : '';
      parts.push(name ? `[附件：${name}]` : '[附件]');
    }
  }
  return parts.join('\n\n').trim();
}

function turnOf(node) {
  const location = node && node.location;
  if (!location || (location.kind !== 'turn' && location.kind !== 'step')) return null;
  return location.turn && typeof location.turn.turn === 'number' ? location.turn.turn : null;
}

/**
 * 从 Chat 快照里定位一条已完成的助手回答，以及同轮最早的用户问题。
 * @param {object} chat - useChat 的 ChatSnapshot。
 * @param {unknown} messageId - 助手消息 id（assistant-actions 的 owner prop）。
 * @returns {{ turn: number, answer: string, question: string } | null}
 */
function findAnswerSource(chat, messageId) {
  const nodes = chat && chat.nodes && typeof chat.nodes.values === 'function' ? chat.nodes.values() : null;
  if (!Array.isArray(nodes)) return null;
  let target = null;
  for (const node of nodes) {
    if (!node || node.kind !== 'assistant-step' || !node.data || !node.data.finalNode) continue;
    if (node.data.finalNode.messageId !== messageId) continue;
    target = node;
    break;
  }
  if (!target) return null;
  const answer = assistantText(target.data.blocks);
  if (answer === '') return null;
  const turn = typeof target.data.turn === 'number' ? target.data.turn : turnOf(target);
  let question = '';
  let first = null;
  for (const node of nodes) {
    if (!node || node.kind !== 'user' || turnOf(node) !== turn) continue;
    if (first === null || Number(node.anchorSeq || 0) < Number(first.anchorSeq || 0)) first = node;
  }
  if (first && first.data) question = userText(first.data.content);
  return { turn, answer, question };
}

function sameAnswerSource(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.turn === b.turn && a.answer === b.answer && a.question === b.question;
}

/** 多行引用：空行写成单独的 `>`，保持 Markdown 引用连续。 */
function quoteMarkdown(text) {
  const value = asText(text).replace(/\s+$/u, '');
  if (value.trim() === '') return '';
  return value.split('\n').map((line) => (line === '' ? '>' : `> ${line}`)).join('\n');
}

/** 用第一行有效文字做便签名；非法文件名与超长都交给共享规则处理。 */
function noteTitleFrom(text, fallback) {
  const line = asText(text).split('\n').find((value) => value.trim() !== '') || '';
  const plain = line.replace(/^#{1,6}\s*/u, '').replace(/[`*_~]/g, '').trim();
  const clipped = Array.from(plain).slice(0, MAX_TITLE_CHARS).join('');
  const checked = sanitizeNoteFileName(clipped);
  return checked.error === null ? checked.name : fallback;
}

/**
 * 回答 + 对应问题 → 便签内容。问题放在引用块，回答保留原 Markdown。
 * @param {{ turn: number, answer: string, question: string }} source
 * @param {{ sessionId?: unknown, messageId?: unknown, fallbackTitle: string }} options
 */
function answerCapture(source, options) {
  const question = source && typeof source.question === 'string' ? source.question.trim() : '';
  const answer = source && typeof source.answer === 'string' ? source.answer.trim() : '';
  const body = [quoteMarkdown(question), answer].filter((part) => part !== '').join('\n\n');
  return {
    kind: 'answer',
    title: noteTitleFrom(question, options.fallbackTitle),
    body: body,
    sessionId: options.sessionId,
    messageId: options.messageId,
    turn: source ? source.turn : null,
  };
}

/**
 * 整段会话 Markdown（DSH 自带导出格式）→ 便签标题与正文。
 * 首行若是 `# 标题`，把它作为便签名，其余作为正文。
 */
function sessionCapture(markdown, options) {
  const text = asText(markdown).trim();
  if (text === '') return { kind: 'session', title: options.fallbackTitle, body: '', sessionId: options.sessionId };
  const lines = text.split('\n');
  const heading = /^#\s+(.+)$/u.exec(lines[0].trim());
  if (!heading) return { kind: 'session', title: options.fallbackTitle, body: text, sessionId: options.sessionId };
  return {
    kind: 'session',
    title: noteTitleFrom(heading[1], options.fallbackTitle),
    body: lines.slice(1).join('\n').trim(),
    sessionId: options.sessionId,
  };
}

/** 旧版 DSH 没有 Markdown 导出路由时，用当前 Chat 快照拼一份简化记录。 */
function fallbackSessionMarkdown(chat) {
  const nodes = chat && chat.legacy && Array.isArray(chat.legacy.nodes) ? chat.legacy.nodes : [];
  const parts = [];
  for (const node of nodes) {
    if (!node) continue;
    if (node.kind === 'user') {
      const text = userText(node.content);
      if (text !== '') parts.push(quoteMarkdown(text));
    } else if (node.kind === 'assistant') {
      const text = assistantText(node.blocks);
      if (text !== '') parts.push(text);
    }
  }
  return parts.join('\n\n');
}

export {
  assistantText, userText, findAnswerSource, sameAnswerSource, quoteMarkdown, noteTitleFrom,
  answerCapture, sessionCapture, fallbackSessionMarkdown,
};
