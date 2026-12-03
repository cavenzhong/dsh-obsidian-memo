import test from 'node:test'
import assert from 'node:assert/strict'
import { captureNodes, flush, getTestApi, hookRunner, loadClient } from '../../test-support/client.mjs'

function apiFor(t) {
  return getTestApi(loadClient(t).mod)
}

function chatFixture() {
  return {
    nodes: {
      values: () => [
        { kind: 'user', anchorSeq: 1, location: { kind: 'step', turn: { turn: 2 } }, data: { content: [{ type: 'text', text: '第一个问题\n第二行' }] } },
        { kind: 'assistant-step', anchorSeq: 2, location: { kind: 'step', turn: { turn: 2 } }, data: { turn: 2, finalNode: { messageId: 'm1' }, blocks: [{ kind: 'reasoning', text: '思考内容' }, { kind: 'text', text: '第一段回答' }] } },
        { kind: 'user', anchorSeq: 3, location: { kind: 'step', turn: { turn: 3 } }, data: { content: [{ type: 'text', text: '第二个问题' }] } },
        { kind: 'assistant-step', anchorSeq: 4, location: { kind: 'step', turn: { turn: 3 } }, data: { turn: 3, finalNode: { messageId: 'm2' }, blocks: [{ kind: 'text', text: '第二段回答' }] } },
      ],
    },
    legacy: {
      nodes: [
        { kind: 'user', content: [{ type: 'text', text: '问题' }] },
        { kind: 'assistant', blocks: [{ kind: 'text', text: '回答' }] },
      ],
    },
  }
}

function findClass(nodes, name) {
  return nodes.find(({ props }) => props && typeof props.className === 'string' && props.className.split(' ').includes(name))
}

test('回答来源：按 messageId 找到回答和同轮最早问题，跳过思考与其它轮次', (t) => {
  const { dshCapture } = apiFor(t)
  assert.deepEqual(dshCapture.findAnswerSource(chatFixture(), 'm1'), {
    turn: 2,
    answer: '第一段回答',
    question: '第一个问题\n第二行',
  })
  assert.deepEqual(dshCapture.findAnswerSource(chatFixture(), 'm2'), {
    turn: 3,
    answer: '第二段回答',
    question: '第二个问题',
  })
  assert.equal(dshCapture.findAnswerSource(chatFixture(), 'missing'), null)
  const history = chatFixture()
  const all = history.nodes.values()
  history.nodes.values = () => [all[1]]
  assert.equal(dshCapture.findAnswerSource(history, 'm1').question, '')
  assert.equal(dshCapture.sameAnswerSource(null, null), true)
  assert.equal(dshCapture.sameAnswerSource({ turn: 2, answer: 'a', question: 'q' }, { turn: 2, answer: 'a', question: 'q' }), true)
  assert.equal(dshCapture.sameAnswerSource({ turn: 2, answer: 'a', question: 'q' }, { turn: 3, answer: 'a', question: 'q' }), false)
})

test('Markdown 组装：问题引用、标题清洗、整段会话标题拆分与旧版回退', (t) => {
  const { dshCapture } = apiFor(t)
  assert.equal(dshCapture.quoteMarkdown('一\n\n二'), '> 一\n>\n> 二')
  assert.equal(dshCapture.noteTitleFrom('## 标题 / 带斜杠', '回退'), '标题 带斜杠')
  assert.equal(dshCapture.noteTitleFrom('   ', '回退'), '回退')
  const answer = dshCapture.answerCapture({ turn: 2, answer: '正文', question: '问题' }, { fallbackTitle: '回退', sessionId: 's', messageId: 'm' })
  assert.equal(answer.kind, 'answer')
  assert.equal(answer.title, '问题')
  assert.equal(answer.body, '> 问题\n\n正文')
  assert.equal(answer.sessionId, 's')
  assert.equal(answer.messageId, 'm')
  const session = dshCapture.sessionCapture('# 会话标题\n\n> 问\n\n答\n', { fallbackTitle: '回退', sessionId: 's' })
  assert.equal(session.title, '会话标题')
  assert.equal(session.body, '> 问\n\n答')
  const noHeading = dshCapture.sessionCapture('只有正文', { fallbackTitle: '回退', sessionId: 's' })
  assert.equal(noHeading.title, '回退')
  assert.equal(noHeading.body, '只有正文')
  assert.deepEqual(dshCapture.sessionCapture('   ', { fallbackTitle: '回退', sessionId: 's' }), {
    kind: 'session', title: '回退', body: '', sessionId: 's',
  })
  assert.equal(dshCapture.fallbackSessionMarkdown(chatFixture()), '> 问题\n\n回答')
})

test('入口开关默认打开，关闭只写当前浏览器；待保存内容可排队并清理', (t) => {
  const loaded = loadClient(t)
  const api = getTestApi(loaded.mod)
  const { dshCapture } = api
  assert.equal(dshCapture.readDshCaptureEnabled(), true)
  dshCapture.writeDshCaptureEnabled(false)
  assert.equal(dshCapture.readDshCaptureEnabled(), false)
  assert.equal(loaded.storage.getItem(dshCapture.DSH_CAPTURE_ENABLED_KEY), 'off')
  dshCapture.writeDshCaptureEnabled(true)
  assert.equal(dshCapture.readDshCaptureEnabled(), true)
  assert.equal(loaded.storage.getItem(dshCapture.DSH_CAPTURE_ENABLED_KEY), 'on')
  const queued = dshCapture.queueDshCapture({ kind: 'answer', title: '标题', body: '正文' })
  assert.equal(queued.id, 1)
  assert.equal(dshCapture.getDshCaptureRequest().title, '标题')
  dshCapture.clearDshCapture()
  assert.equal(dshCapture.getDshCaptureRequest(), null)
})

test('回答入口：渲染保存按钮，点击排队并切到便签面板', (t) => {
  const runner = hookRunner(t)
  let opened = 0
  const props = {
    t: (key) => key, messageId: 'm1', sessionId: 's1', openPanel: () => { opened += 1 },
    useChat: (select) => select(chatFixture()),
  }
  const render = () => runner.render(runner.api.components.AnswerCaptureAction, props)
  const node = render()
  assert.equal(node.type, 'button')
  assert.equal(node.props.className, 'SN_dshEntryBtn')
  node.props.onClick()
  const pending = runner.api.dshCapture.getDshCaptureRequest()
  assert.equal(pending.kind, 'answer')
  assert.equal(pending.title, '第一个问题')
  assert.equal(pending.body, '> 第一个问题\n> 第二行\n\n第一段回答')
  assert.equal(opened, 1)
})

test('会话入口：读取整段 Markdown 后排队，入口关闭时不渲染', async (t) => {
  const runner = hookRunner(t)
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({ ok: true, text: async () => '# 会话\n\n> 问\n\n答' })
  t.after(() => { globalThis.fetch = originalFetch })
  let opened = 0
  const props = {
    t: (key) => key, sessionId: 's1', openPanel: () => { opened += 1 },
    useChat: (select) => select(chatFixture()),
  }
  const render = () => runner.render(runner.api.components.SessionCaptureAction, props)
  const node = render()
  assert.equal(node.type, 'button')
  assert.equal(node.props.className, 'SN_dshHeaderBtn')
  node.props.onClick()
  await flush()
  const pending = runner.api.dshCapture.getDshCaptureRequest()
  assert.equal(pending.kind, 'session')
  assert.equal(pending.title, '会话')
  assert.equal(pending.body, '> 问\n\n答')
  assert.equal(opened, 1)
  runner.api.dshCapture.writeDshCaptureEnabled(false)
  assert.equal(render(), null)
})

test('保存弹窗：选择工作空间后调用 createNote，成功后通知面板并清理待保存内容', async (t) => {
  const runner = hookRunner(t)
  const oldDocument = globalThis.document
  globalThis.document = { addEventListener() {}, removeEventListener() {} }
  t.after(() => { globalThis.document = oldDocument })
  const api = runner.api
  api.dshCapture.queueDshCapture({ kind: 'answer', title: '问题', body: '> 问题\n\n回答' })
  const calls = []
  let created = null, selected = null
  const props = {
    t: (key) => key,
    settings: { vaultPath: '/vault', notesDir: '/vault/notes' },
    workspaces: {
      activeId: 'all',
      entries: [
        { id: 'all', primary: true, label: '主空间' },
        { id: 'w2', path: '项目', label: '项目' },
      ],
      targetFor: (entry) => entry.primary ? '/vault/notes' : '/vault/' + entry.path,
      select: (id) => { selected = id },
    },
    request: async (endpoint, payload) => {
      calls.push({ endpoint, payload })
      return { note: { path: '/vault/notes/问题.md' } }
    },
    onCreated: (result, message) => { created = { result, message } },
    onOpenSettings: () => {},
  }
  const render = () => captureNodes(runner.render(api.components.DshCaptureLayer, props))
  let nodes = render()
  assert.ok(findClass(nodes, 'SN_captureDialog'))
  const radios = nodes.filter((node) => node.type === 'input' && node.props.type === 'radio')
  assert.equal(radios.length, 2)
  radios[1].props.onChange()
  nodes = render()
  const save = findClass(nodes, 'SN_primaryBtn')
  save.props.onClick()
  await flush()
  assert.deepEqual(calls, [{ endpoint: 'createNote', payload: { title: '问题', body: '> 问题\n\n回答', targetDir: '/vault/项目' } }])
  assert.equal(selected, 'w2')
  assert.deepEqual(created, { result: { note: { path: '/vault/notes/问题.md' } }, message: 'dsh.capture.saved' })
  assert.equal(api.dshCapture.getDshCaptureRequest(), null)
  assert.deepEqual(render(), [])
  api.dshCapture.clearDshCapture()
})

test('保存弹窗：文件名重复时自动加序号重试，不打断保存', async (t) => {
  const runner = hookRunner(t)
  const oldDocument = globalThis.document
  globalThis.document = { addEventListener() {}, removeEventListener() {} }
  t.after(() => { globalThis.document = oldDocument })
  const api = runner.api
  api.dshCapture.queueDshCapture({ kind: 'answer', title: '问题', body: '> 问题\n\n回答' })
  const titles = []
  const props = {
    t: (key) => key,
    settings: { vaultPath: '/vault', notesDir: '/vault/notes' },
    workspaces: {
      activeId: 'all', entries: [{ id: 'all', primary: true, label: '主空间' }],
      targetFor: () => '/vault/notes', select: () => {},
    },
    request: async (endpoint, payload) => {
      titles.push(payload.title)
      if (titles.length < 3) { const error = new Error('同名便签已存在'); error.code = 'exists'; throw error }
      return { note: { path: '/vault/notes/问题 3.md' } }
    },
    onCreated: () => {},
    onOpenSettings: () => {},
  }
  const render = () => captureNodes(runner.render(api.components.DshCaptureLayer, props))
  const wait = async () => { for (let index = 0; index < 5; index += 1) await flush() }
  render()
  findClass(render(), 'SN_primaryBtn').props.onClick()
  await wait()
  assert.deepEqual(titles, ['问题', '问题 2', '问题 3'])
  assert.equal(api.dshCapture.getDshCaptureRequest(), null)
})
