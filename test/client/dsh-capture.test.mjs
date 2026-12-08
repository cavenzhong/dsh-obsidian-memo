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
  }
}

function findClass(nodes, name) {
  return nodes.find(({ props }) => props && typeof props.className === 'string' && props.className.split(' ').includes(name))
}

function readText(node) {
  return typeof node === 'string' ? node : (node?.children || []).map(readText).join('')
}

const LABELS = { questionLabel: '问题', answerLabel: '回答' }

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

test('单条回答：问题与回答各有一个小标题，标题来自问题首行', (t) => {
  const { dshCapture } = apiFor(t)
  const answer = dshCapture.answerCapture({ turn: 2, answer: '正文\n\n- 列表', question: '问题' }, {
    fallbackTitle: '回退', sessionId: 's', messageId: 'm', ...LABELS,
  })
  assert.equal(answer.kind, 'answer')
  assert.equal(answer.title, '问题')
  assert.equal(answer.body, '## 问题\n\n问题\n\n## 回答\n\n正文\n\n- 列表')
  assert.equal(answer.sessionId, 's')
  assert.equal(answer.messageId, 'm')
  assert.equal(dshCapture.noteTitleFrom('## 标题 / 带斜杠', '回退'), '标题 带斜杠')
  assert.equal(dshCapture.noteTitleFrom('   ', '回退'), '回退')
})

test('整段会话：Host 问答对按问题/回答分节，多轮用分割线隔开', (t) => {
  const { dshCapture } = apiFor(t)
  const capture = dshCapture.transcriptCapture({
    title: '会话标题',
    turns: [
      { question: '第一问', answer: '第一答' },
      { question: '第二问', answer: '第二答' },
      { question: '只有问题', answer: '' },
    ],
  }, { sessionId: 's', fallbackTitle: '回退', ...LABELS })
  assert.equal(capture.kind, 'session')
  assert.equal(capture.title, '会话标题')
  assert.equal(capture.body, [
    '## 问题', '', '第一问', '', '## 回答', '', '第一答',
    '', '---', '',
    '## 问题', '', '第二问', '', '## 回答', '', '第二答',
    '', '---', '',
    '## 问题', '', '只有问题',
  ].join('\n'))
  assert.equal(capture.sessionId, 's')
  const empty = dshCapture.transcriptCapture({ title: '', turns: [] }, { sessionId: 's', fallbackTitle: '回退', ...LABELS })
  assert.equal(empty.body, '')
  assert.equal(empty.title, '回退')
})

test('旧版导出回退：剥掉折叠詳情与工具日志，只重组用户问题和最终回答', (t) => {
  const { dshCapture } = apiFor(t)
  const exportText = `# 会话标题

> 第一问
>
> 第二行

<details><summary>184 previous messages</summary>

**Tool: \`bash\`**

\`\`\`json
{"command":"op"}
\`\`\`

**Result**

\`\`\`
log
\`\`\`

</details>

第一答

> 第二问

第二答
`
  const parsed = dshCapture.parseSessionExport(exportText)
  assert.equal(parsed.title, '会话标题')
  assert.deepEqual(parsed.turns, [
    { question: '第一问\n\n第二行', answer: '第一答' },
    { question: '第二问', answer: '第二答' },
  ])
  const capture = dshCapture.sessionExportCapture(exportText, { sessionId: 's', fallbackTitle: '回退', ...LABELS })
  assert.equal(capture.body, [
    '## 问题', '', '第一问', '', '第二行', '', '## 回答', '', '第一答',
    '', '---', '',
    '## 问题', '', '第二问', '', '## 回答', '', '第二答',
  ].join('\n'))
  assert.equal(dshCapture.parseSessionExport('   ').turns.length, 0)
  assert.equal(dshCapture.sessionExportCapture('   ', { sessionId: 's', fallbackTitle: '回退', ...LABELS }).body, '')
})

test('整段导出回退保留已回答轮次，忽略尾部提问及工具过程', (t) => {
  const { dshCapture } = getTestApi(loadClient(t).mod)
  const pending = '> 未回答\n\n<details><summary>1 previous message</summary>工具过程</details>'
  const answered = '> 第一问\n\n```txt\n> 代码而非提问\n```\n\n> 第二问\n\n第二答'
  assert.deepEqual(dshCapture.parseSessionExport(`${answered}\n\n${pending}`).turns, [
    { question: '第一问', answer: '```txt\n> 代码而非提问\n```' },
    { question: '第二问', answer: '第二答' },
  ])
  assert.equal(dshCapture.sessionExportCapture(pending, LABELS).body, '')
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

test('回答入口：渲染保存按钮，点击排队问答并切到便签面板', (t) => {
  const runner = hookRunner(t)
  let opened = 0
  const props = {
    t: (key) => ({ 'dsh.capture.questionLabel': '问题', 'dsh.capture.answerLabel': '回答' }[key] || key),
    messageId: 'm1', sessionId: 's1', openPanel: () => { opened += 1 },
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
  assert.equal(pending.body, '## 问题\n\n第一个问题\n第二行\n\n## 回答\n\n第一段回答')
  assert.equal(opened, 1)
})

test('整段入口：优先使用 Host 问答接口，失败时回退 DSH 导出', async (t) => {
  const runner = hookRunner(t)
  const calls = []
  const tUi = (key) => ({ 'dsh.capture.questionLabel': '问题', 'dsh.capture.answerLabel': '回答' }[key] || key)
  runner.connect(async (channel, endpoint) => {
    calls.push(endpoint)
    if (endpoint === 'sessionTranscript') {
      return { ok: true, value: { title: '会话', turns: [{ question: '问', answer: '答' }] } }
    }
    return { ok: true, value: {} }
  })
  let opened = 0
  await runner.api.dshCapture.captureSession('s1', { t: tUi, openPanel: () => { opened += 1 } })
  assert.deepEqual(calls, ['sessionTranscript'])
  let pending = runner.api.dshCapture.getDshCaptureRequest()
  assert.equal(pending.title, '会话')
  assert.equal(pending.body, '## 问题\n\n问\n\n## 回答\n\n答')
  assert.equal(opened, 1)
  runner.api.dshCapture.clearDshCapture()

  const oldFetch = globalThis.fetch
  globalThis.fetch = async () => ({
    ok: true,
    text: async () => '# 导出标题\n\n> 问\n\n<details><summary>1 previous message</summary>\n\n工具日志\n\n</details>\n\n答',
  })
  t.after(() => { globalThis.fetch = oldFetch })
  runner.connect(async (channel, endpoint) => {
    calls.push(endpoint)
    if (endpoint === 'sessionTranscript') return { ok: false, error: { code: 'read-failed', message: 'x' } }
    return { ok: true, value: {} }
  })
  await runner.api.dshCapture.captureSession('s1', { t: tUi, openPanel: () => { opened += 1 } })
  pending = runner.api.dshCapture.getDshCaptureRequest()
  assert.equal(pending.title, '导出标题')
  assert.equal(pending.body, '## 问题\n\n问\n\n## 回答\n\n答')
  assert.equal(opened, 2)
})

test('Host 成功返回空会话时提示空内容，不回退导出或打开面板', async (t) => {
  const runner = hookRunner(t)
  runner.connect(async () => ({ ok: true, value: { title: '只提问', turns: [] } }))
  const originalFetch = globalThis.fetch
  let fetches = 0, opened = 0
  globalThis.fetch = async () => { fetches++; throw new Error('unexpected fallback') }
  t.after(() => { globalThis.fetch = originalFetch })
  await assert.rejects(runner.api.dshCapture.captureSession('s1', {
    t: (key) => key, openPanel: () => { opened++ },
  }), /dsh\.capture\.empty/)
  assert.deepEqual([fetches, opened, runner.api.dshCapture.getDshCaptureRequest()], [0, 0, null])
})

test('保存弹窗：选择工作空间后调用 createNote，保存按钮在取消左侧', async (t) => {
  const runner = hookRunner(t)
  const oldDocument = globalThis.document
  globalThis.document = { addEventListener() {}, removeEventListener() {} }
  t.after(() => { globalThis.document = oldDocument })
  const api = runner.api
  api.dshCapture.queueDshCapture({ kind: 'session', title: '会话', body: '## 问题\n\n问\n\n## 回答\n\n答' })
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
      return { note: { path: '/vault/notes/会话.md' } }
    },
    onCreated: (result, message) => { created = { result, message } },
    onOpenSettings: () => {},
  }
  const render = () => captureNodes(runner.render(api.components.DshCaptureLayer, { ...props, capture: api.dshCapture.getDshCaptureRequest() }))
  let nodes = render()
  assert.ok(findClass(nodes, 'SN_captureDialog'))
  assert.equal(readText(findClass(nodes, 'SN_dshCaptureTitle')), 'dsh.capture.sessionDialogTitle')
  assert.equal(readText(findClass(nodes, 'SN_dshCaptureHint')), 'dsh.capture.dialogHint')
  assert.equal(readText(findClass(nodes, 'SN_captureKind')), 'dsh.capture.kindSession')
  assert.equal(readText(findClass(nodes, 'SN_captureNoteTitle')), '会话')
  assert.deepEqual(findClass(nodes, 'SN_captureFoot').children.map((node) => node.props.className), ['SN_primaryBtn', 'SN_ghostBtn'])
  const save = findClass(nodes, 'SN_primaryBtn')
  assert.deepEqual(save.children, ['settings.save'])
  const radios = nodes.filter((node) => node.type === 'input' && node.props.type === 'radio')
  assert.equal(radios.length, 2)
  radios[1].props.onChange()
  nodes = render()
  findClass(nodes, 'SN_primaryBtn').props.onClick()
  await flush()
  assert.deepEqual(calls, [{ endpoint: 'createNote', payload: { title: '会话', body: '## 问题\n\n问\n\n## 回答\n\n答', targetDir: '/vault/项目' } }])
  assert.deepEqual(created, { result: { note: { path: '/vault/notes/会话.md' } }, message: 'dsh.capture.saved' })
  assert.equal(api.dshCapture.getDshCaptureRequest(), null)
  assert.equal(selected, 'w2')
  api.dshCapture.clearDshCapture()
})

test('保存弹窗：文件名重复时自动加序号重试，不打断保存', async (t) => {
  const runner = hookRunner(t)
  const oldDocument = globalThis.document
  globalThis.document = { addEventListener() {}, removeEventListener() {} }
  t.after(() => { globalThis.document = oldDocument })
  const api = runner.api
  api.dshCapture.queueDshCapture({ kind: 'answer', title: '问题', body: '## 问题\n\n问题\n\n## 回答\n\n回答' })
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
  const render = () => captureNodes(runner.render(api.components.DshCaptureLayer, { ...props, capture: api.dshCapture.getDshCaptureRequest() }))
  const wait = async () => { for (let index = 0; index < 5; index += 1) await flush() }
  render()
  findClass(render(), 'SN_primaryBtn').props.onClick()
  await wait()
  assert.deepEqual(titles, ['问题', '问题 2', '问题 3'])
})

test('保存弹窗：单条回答使用回答标题、类型和确认文案', async (t) => {
  const runner = hookRunner(t)
  const oldDocument = globalThis.document
  globalThis.document = { addEventListener() {}, removeEventListener() {} }
  t.after(() => { globalThis.document = oldDocument })
  const api = runner.api
  api.dshCapture.queueDshCapture({ kind: 'answer', title: '问题', body: '## 问题\n\n问题\n\n## 回答\n\n回答' })
  const nodes = captureNodes(runner.render(api.components.DshCaptureLayer, {
    capture: api.dshCapture.getDshCaptureRequest(), t: (key) => key,
    settings: { vaultPath: '/vault', notesDir: '/vault/notes' },
    workspaces: {
      activeId: 'all', entries: [{ id: 'all', primary: true, label: '主空间' }],
      targetFor: () => '/vault/notes', select: () => {},
    },
    request: async () => ({ note: { path: '/vault/notes/问题.md' } }),
    onCreated: () => {},
    onOpenSettings: () => {},
  }))
  assert.equal(readText(findClass(nodes, 'SN_dshCaptureTitle')), 'dsh.capture.answerDialogTitle')
  assert.equal(readText(findClass(nodes, 'SN_captureKind')), 'dsh.capture.kindAnswer')
  assert.deepEqual(findClass(nodes, 'SN_primaryBtn').children, ['settings.save'])
  api.dshCapture.clearDshCapture()
})

test('保存中再次导入：先完成当前写入，双击和迟到的取消都不会影响下一项', async (t) => {
  const runner = hookRunner(t), api = runner.api.dshCapture
  const capture = api.queueDshCapture({ kind: 'answer', title: 'A', body: 'A' })
  let finish, writes = 0
  const nodes = captureNodes(runner.render(runner.api.components.DshCaptureLayer, {
    capture, t: (key) => key, settings: { vaultPath: '/v', notesDir: '/v/n' },
    workspaces: { activeId: 'n', entries: [{ id: 'n' }], targetFor: () => '/v/n', select() {} },
    request: () => { writes++; return new Promise((resolve) => { finish = resolve }) }, onCreated() {},
  }))
  const save = findClass(nodes, 'SN_primaryBtn').props.onClick
  const cancel = findClass(nodes, 'SN_ghostBtn').props.onClick
  const pending = save(); save(); cancel()
  const next = api.queueDshCapture({ kind: 'session', title: 'B', body: 'B' })
  assert.equal(api.getDshCaptureRequest(), capture)
  finish({}); await pending
  api.clearDshCapture(capture.id)
  assert.equal(api.getDshCaptureRequest(), next)
  assert.equal(writes, 1)
})

test('旧版导出：折叠结束符不进入回答，代码围栏中的 > 也不是下一轮提问', (t) => {
  const { dshCapture } = apiFor(t)
  const body = '```sh\n> out.txt\n```'
  const text = '# 标题\n\n> 问\n\n<details><summary>1 previous message</summary><details>log</details></details>\n\n' + body
  assert.deepEqual(dshCapture.parseSessionExport(text).turns, [{ question: '问', answer: body }])
})

test('权威会话快照没有最终回答时，不下载旧版导出来猜测答案', async (t) => {
  const runner = hookRunner(t)
  runner.connect(async () => ({ ok: true, value: { title: '', turns: [] } }))
  let fetched = false
  t.mock.method(globalThis, 'fetch', async () => { fetched = true; return { ok: false } })
  await assert.rejects(runner.api.dshCapture.captureSession('s', { t: (key) => key }), /dsh.capture.empty/)
  assert.equal(fetched, false)
})
