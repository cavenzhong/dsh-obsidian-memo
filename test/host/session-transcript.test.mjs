import test from 'node:test'
import assert from 'node:assert/strict'
import { formatSessionTranscript } from '../../lib/host/session-transcript.js'
import { makeCase } from '../../test-support/host.mjs'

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

test('整段会话折叠：未回答、仅工具调用和空白回答不写入便签', () => {
  const question = (seq, text) => event('user/message', seq, {
    source: { kind: 'user' }, content: [{ type: 'text', text }],
  })
  const answer = (seq, text, tools = []) => event('assistant/message', seq, {
    message: { content: [{ type: 'text', text }, ...tools] },
  })
  const unfinished = [
    event('turn/start', 6, {}), question(7, '未回答'),
    answer(8, '中间过程', [{ type: 'tool-call' }]), answer(9, ' \t '), event('turn/end', 10, {}),
  ]
  assert.deepEqual(formatSessionTranscript(unfinished).turns, [])
  assert.deepEqual(formatSessionTranscript([
    event('turn/start', 1, {}), question(2, '已回答'), answer(3, '旧答'),
    answer(4, '最终答'), event('turn/end', 5, {}), ...unfinished,
  ]).turns, [{ question: '已回答', answer: '最终答' }])
})

test('sessionTranscript RPC：只有未回答轮次时返回成功空会话', async (t) => {
  const context = await makeCase({ ctx: { sessionQuery: {
    async readSession(id) {
      assert.equal(id, 'session-under-test')
      return { events: [
        event('session/title', 1, { title: '尚未完成' }),
        event('turn/start', 2, {}),
        event('user/message', 3, { source: { kind: 'user' }, content: [{ type: 'text', text: '还没有回答' }] }),
        event('assistant/message', 4, { message: { content: [{ type: 'tool-call' }] } }),
      ] }
    },
  } } })
  t.after(context.disposeAll)
  assert.deepEqual(await context.call('sessionTranscript', { sessionId: 'session-under-test' }), {
    ok: true, value: { title: '尚未完成', turns: [] },
  })
})
