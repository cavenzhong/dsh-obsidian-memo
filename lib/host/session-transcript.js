/** 读取完整会话日志，只折叠用户输入与每轮的最终回答，供便签保存。 */
import { failure } from '../files.js'

function textOf(value) {
  return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : ''
}

/** 用户消息的可见文字；附件只留轻量占位。 */
function userText(content) {
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (!block || typeof block !== 'object') continue
    if (block.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '') parts.push(block.text)
    else if (block.type === 'image') parts.push('[图片]')
    else if (block.type === 'file') {
      const name = block.attachment && typeof block.attachment.name === 'string' ? block.attachment.name : ''
      parts.push(name ? `[附件：${name}]` : '[附件]')
    }
  }
  return parts.join('\n\n').trim()
}

/** 助手消息的正文；带工具调用的中间消息不算最终回答。 */
function assistantText(content) {
  if (!Array.isArray(content)) return { text: '', toolCall: false }
  const parts = []
  let toolCall = false
  for (const block of content) {
    if (!block || typeof block !== 'object') continue
    if (block.type === 'tool-call') toolCall = true
    else if (block.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '') parts.push(block.text)
  }
  return { text: parts.join('\n\n').trim(), toolCall }
}

/**
 * 把完整 Session 事件日志折叠为按轮次排列的问答对。
 * @param {readonly object[]} events - 按 seq 排序的完整事件日志。
 * @returns {{ title: string, turns: { question: string, answer: string }[] }}
 */
function formatSessionTranscript(events) {
  const turns = []
  let current = null
  const begin = () => {
    current = { questions: [], answers: [] }
    turns.push(current)
    return current
  }
  const active = () => current || begin()
  for (const event of events) {
    if (!event || typeof event.type !== 'string') continue
    switch (event.type) {
      case 'turn/start':
        begin()
        break
      case 'turn/end':
        current = null
        break
      case 'user/message': {
        if (event.surfaceOp !== 'append' || !event.data || !event.data.source || event.data.source.kind !== 'user') break
        const text = userText(event.data.content)
        if (text !== '') active().questions.push(text)
        break
      }
      case 'assistant/message': {
        if (event.surfaceOp !== 'append' || !event.data || !event.data.message) break
        const result = assistantText(event.data.message.content)
        if (!result.toolCall && result.text !== '') active().answers.push(result.text)
        break
      }
      default:
        break
    }
  }
  const pairs = turns
    .map((turn) => ({ question: turn.questions.join('\n\n'), answer: turn.answers.at(-1) || '' }))
    .filter((pair) => pair.question !== '' || pair.answer !== '')
  const titleEvent = events.findLast((event) => event && event.type === 'session/title')
  const title = titleEvent && titleEvent.data ? textOf(titleEvent.data.title) : ''
  return { title, turns: pairs }
}

/** Host RPC：读取任意已持久化/活跃会话的完整日志并返回纯文本问答。 */
function createSessionTranscriptEndpoint({ ctx }) {
  async function endpointSessionTranscript(payload) {
    const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId.trim() : ''
    if (sessionId === '') throw failure('bad-request', '缺少会话 ID')
    const sessionQuery = ctx.get('sessionQuery')
    if (!sessionQuery || typeof sessionQuery.readSession !== 'function') {
      throw failure('unavailable', '当前 DSH 不支持读取整段会话')
    }
    try {
      const snapshot = await sessionQuery.readSession(sessionId)
      return formatSessionTranscript(snapshot.events)
    } catch (error) {
      // 不把底层路径写进浏览器提示；Client 会退回 DSH 自带导出。
      throw failure('read-failed', '无法读取会话内容')
    }
  }
  return { endpointSessionTranscript }
}

export { createSessionTranscriptEndpoint, formatSessionTranscript, userText, assistantText }
