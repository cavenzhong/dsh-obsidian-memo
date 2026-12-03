import test from 'node:test'
import assert from 'node:assert/strict'
import { formatSessionTranscript } from '../../lib/host/session-transcript.js'

const event = (type, seq, data, extra = {}) => ({ type, seq, time: seq, data, surfaceOp: 'append', ...extra })

test('整段会话折叠：只保留用户输入与每轮最终回答，忽略思考、工具和上下文', () => {
  const events = [
    event('session/title', 1, { title: '会话标题' }),
    event('turn/start', 2, {}),
    event('user/message', 3, { id: 'u1', source: { kind: 'user' }, content: [
      { type: 'text', text: '第一问' },
      { type: 'image', attachment: { name: 'a.png' } },
    ] }),
    event('assistant/message', 4, { message: { content: [
      { type: 'reasoning', text: '思考过程' },
      { type: 'text', text: '中间说明' },
      { type: 'tool-call', callId: 'c1', name: 'bash', args: '{}' },
    ] } }),
    event('assistant/message', 5, { message: { content: [{ type: 'text', text: '第一答' }] } }),
    event('turn/end', 6, {}),
    event('turn/start', 7, {}),
    event('user/message', 8, { id: 'u2', source: { kind: 'user' }, content: [{ type: 'text', text: '第二问' }] }),
    event('assistant/message', 9, { message: { content: [{ type: 'text', text: '第二答' }] } }),
    event('turn/end', 10, {}),
    // 非用户来源 / 替换型事件 / 无正文的消息都不进入便签。
    event('user/message', 11, { id: 'u3', source: { kind: 'system' }, content: [{ type: 'text', text: '系统注入' }] }),
    event('turn/start', 12, {}),
    event('user/message', 13, { id: 'u4', source: { kind: 'user' }, content: [{ type: 'text', text: '替换' }] }, { surfaceOp: 'replace' }),
    event('assistant/message', 14, { message: { content: [{ type: 'tool-call', callId: 'c2', name: 'read', args: '{}' }] } }),
    event('turn/end', 15, {}),
  ]
  assert.deepEqual(formatSessionTranscript(events), {
    title: '会话标题',
    turns: [
      { question: '第一问\n\n[图片]', answer: '第一答' },
      { question: '第二问', answer: '第二答' },
    ],
  })
})

test('整段会话折叠：没有标题、只有回答或空日志时都能处理', () => {
  assert.deepEqual(formatSessionTranscript([]), { title: '', turns: [] })
  const noTitle = [
    event('turn/start', 1, {}),
    event('assistant/message', 2, { message: { content: [{ type: 'text', text: '只有回答' }] } }),
  ]
  assert.deepEqual(formatSessionTranscript(noTitle), {
    title: '',
    turns: [{ question: '', answer: '只有回答' }],
  })
})
