/** DSH 对话 → 便签：把回答/整段会话整理成可保存的问答 Markdown。 */
import { openingFence, closesFence } from '../../shared/markdown.js';
import { formatQaMarkdown } from '../../shared/conversation-note.js';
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

/** 用第一行有效文字做便签名；非法文件名与超长都交给共享规则处理。 */
function noteTitleFrom(text, fallback) {
  const line = asText(text).split('\n').find((value) => value.trim() !== '') || '';
  const plain = line.replace(/^#{1,6}\s*/u, '').replace(/[`*_~]/g, '').trim();
  const clipped = Array.from(plain).slice(0, MAX_TITLE_CHARS).join('');
  const checked = sanitizeNoteFileName(clipped);
  return checked.error === null ? checked.name : fallback;
}

function labelsOf(options) {
  return {
    question: options && options.questionLabel,
    answer: options && options.answerLabel,
  };
}

/** 回答 + 对应问题 → 便签内容；问题与回答各用一个小标题。 */
function answerCapture(source, options) {
  const question = source && typeof source.question === 'string' ? source.question.trim() : '';
  const answer = source && typeof source.answer === 'string' ? source.answer.trim() : '';
  return {
    kind: 'answer',
    title: noteTitleFrom(question, options.fallbackTitle),
    body: formatQaMarkdown([{ question, answer }], labelsOf(options)),
    sessionId: options.sessionId,
    messageId: options.messageId,
    turn: source ? source.turn : null,
  };
}

/** Host 已折叠好的问答对 → 便签内容。 */
function transcriptCapture(transcript, options) {
  const turns = transcript && Array.isArray(transcript.turns) ? transcript.turns : [];
  return {
    kind: 'session',
    title: noteTitleFrom(transcript && transcript.title, options.fallbackTitle),
    body: formatQaMarkdown(turns, labelsOf(options)),
    sessionId: options.sessionId,
  };
}

/** 找到与 from 处 `<details>` 配对的闭合标签；details 里可能再嵌 details。 */
function detailsEndAt(text, from) {
  const tags = /<\/?details\b/gi;
  tags.lastIndex = from;
  let depth = 1;
  let match;
  while ((match = tags.exec(text)) !== null) {
    if (match[0].charAt(1) === '/') depth -= 1;
    else depth += 1;
    if (depth === 0) return tags.lastIndex;
  }
  return -1;
}

/** 去掉 DSH 导出里的「N previous messages」折叠详情（工具调用、中间过程）与文件路径头。 */
function stripSessionDetails(markdown) {
  const text = asText(markdown).trim();
  const parts = [];
  const summary = /<details><summary>\d+ previous messages?<\/summary>/gi;
  let cursor = 0;
  while (true) {
    const match = summary.exec(text);
    if (!match) break;
    parts.push(text.slice(cursor, match.index), '\n\n');
    const end = detailsEndAt(text, summary.lastIndex);
    if (end < 0) { cursor = text.length; break; }
    cursor = summary.lastIndex = end;
  }
  parts.push(text.slice(cursor));
  return parts.join('').replace(/\n\nSession file:\n\n```text[\s\S]*?```/i, '').trim();
}

/**
 * 旧版回退：把 DSH 自带整段导出中剩下的用户引用与最终回答重新分组。
 * 导出里的用户消息总是以 `>` 开头；`<details>` 中已被剥离。
 */
function parseSessionExport(markdown) {
  const text = stripSessionDetails(markdown);
  const lines = text.split('\n');
  let title = '';
  if (lines.length > 0 && /^#\s+/.test(lines[0].trim())) {
    title = lines[0].replace(/^#\s+/, '').trim();
    lines.shift();
  }
  const turns = [];
  let current = null;
  let mode = 'none';
  let fence = null;
  const begin = () => {
    current = { question: [], answer: [] };
    turns.push(current);
    mode = 'question';
    return current;
  };
  for (const line of lines) {
    if (fence) {
      current.answer.push(line);
      if (closesFence(line, fence)) fence = null;
      continue;
    }
    if (/^>/.test(line)) {
      if (mode !== 'question') {
        if (current && (current.question.length > 0 || current.answer.some((value) => value.trim() !== ''))) begin();
        else if (!current) begin();
        else mode = 'question';
      }
      const unquoted = line === '>' ? '' : line.replace(/^>\s?/, '');
      (current || begin()).question.push(unquoted);
      continue;
    }
    if (!current) begin();
    if (line.trim() === '') {
      if (mode === 'question') current.question.push('');
      else current.answer.push('');
      continue;
    }
    mode = 'answer';
    fence = openingFence(line);
    current.answer.push(line);
  }
  const pairs = turns.map((turn) => ({
    question: turn.question.join('\n').trim(),
    answer: turn.answer.join('\n').trim(),
  })).filter((pair) => pair.answer !== '');
  return { title, turns: pairs };
}

function sessionExportCapture(markdown, options) {
  const parsed = parseSessionExport(markdown);
  return {
    kind: 'session',
    title: noteTitleFrom(parsed.title, options.fallbackTitle),
    body: formatQaMarkdown(parsed.turns, labelsOf(options)),
    sessionId: options.sessionId,
  };
}

export {
  assistantText, userText, findAnswerSource, sameAnswerSource, noteTitleFrom,
  answerCapture, transcriptCapture, sessionExportCapture, parseSessionExport, stripSessionDetails,
};
