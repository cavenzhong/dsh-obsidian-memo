import assert from 'node:assert/strict'
import { formatSessionTranscript } from './lib/host/session-transcript.js'
import { getTestApi, hookRunner, loadClient } from './test-support/client.mjs'

const cleanups = []
const t = { after: (callback) => cleanups.push(callback) }
const { dshCapture } = getTestApi(loadClient(t).mod)
const labels = { fallbackTitle: 'fallback', questionLabel: 'Q', answerLabel: 'A' }
const event = (type, data) => ({ type, data, surfaceOp: 'append' })
const text = (message) => ({ type: 'text', text: message })
const q = (message) => event('user/message', { source: { kind: 'user' }, content: [text(message)] })
const a = (...content) => event('assistant/message', { message: { content } })
const start = event('turn/start', {})
const end = event('turn/end', {})
const tool = a(text('trace'), { type: 'tool-call' })
const answered = [start, q('one'), a(text('old')), a(text('answer')), end]
const unanswered = [start, q('unfinished'), tool, a(text(' \t ')), end]
const probes = {
  'host-mixed': () => assert.deepEqual(formatSessionTranscript([...answered, ...unanswered]).turns, [
    { question: 'one', answer: 'answer' },
  ]),
  'host-empty': () => assert.deepEqual(formatSessionTranscript(unanswered).turns, []),
  'host-answer-only': () => assert.deepEqual(formatSessionTranscript([start, a(text('answer')), end]).turns, [
    { question: '', answer: 'answer' },
  ]),
  'fallback-mixed': () => assert.equal(dshCapture.sessionExportCapture(
    '# title\n\n> one\n\nanswer\n\n> unfinished', labels,
  ).body, '## Q\n\none\n\n## A\n\nanswer'),
  'fallback-empty': () => assert.equal(dshCapture.sessionExportCapture(
    '# title\n\n> unfinished\n\n<details><summary>1 previous message</summary>trace</details>', labels,
  ).body, ''),
  'fallback-fenced': () => assert.deepEqual(dshCapture.parseSessionExport(
    '# title\n\n> one\n\n```txt\n> not another question\n```\n\n> two\n\nsecond\n\n> unfinished',
  ).turns, [{ question: 'one', answer: '```txt\n> not another question\n```' }, { question: 'two', answer: 'second' }]),
  'capture-empty-no-fallback': async () => {
    const runner = hookRunner(t)
    runner.connect(async () => ({ ok: true, value: formatSessionTranscript(unanswered) }))
    let fetches = 0, opened = 0
    const original = globalThis.fetch
    globalThis.fetch = async () => { fetches++; throw new Error('unexpected fallback') }
    try {
      await assert.rejects(
        runner.api.dshCapture.captureSession('session', { t: (key) => key, openPanel: () => { opened++ } }),
        /dsh\.capture\.empty/,
      )
      assert.deepEqual([fetches, opened, runner.api.dshCapture.getDshCaptureRequest()], [0, 0, null])
    } finally { globalThis.fetch = original }
  },
}
const scores = {}
for (const [name, probe] of Object.entries(probes)) {
  try { await probe(); scores[name] = true } catch { scores[name] = false }
}
for (const callback of cleanups.reverse()) await callback()
console.log(JSON.stringify(scores))
