import assert from 'node:assert/strict'
import test from 'node:test'
import { en } from '../../src/client/i18n/en.js'
import { zh } from '../../src/client/i18n/zh.js'
import { captureNodes, deferred, flush, hookRunner } from '../../test-support/client.mjs'

const translator = (dictionary) => (key, args = {}) => (dictionary[key] || key).replace(/\{(\w+)\}/g, (part, name) => args[name] ?? part)
const translate = translator(en)
const items = [{ id: 'a', path: 'a' }, { id: 'b', path: 'b' }]
const settings = { vaultPath: '/vault', notesDir: '/vault/main' }
const baseTime = Date.now()
const notes = [
  ['a/named.md', 'Memo title', 0], ['a/body.md', 'Body match', 1], ['a/sub/old.md', 'Older', 4],
  ['b/other.md', 'Green', 0], ['b/second.md', 'Blue', 3],
].map(([relPath, title, days]) => ({ relPath, path: '/vault/' + relPath, title, created: baseTime - days * 86400000 }))
const findClass = (nodes, name) => nodes.find(({ props }) => props.className?.split(' ').includes(name))
const readText = (node) => (typeof node === 'string' ? node : (node?.children || []).map(readText).join(''))
const component = (nodes, name) => nodes.find(({ type }) => type.name === name)
const expand = (node) => captureNodes(node.type(node.props))

async function setup(t, { split = false, search, fixtureNotes = notes, tUi = translate, panel } = {}) {
  const runner = hookRunner(t, { memoize: true }), { api } = runner
  const old = globalThis.document
  globalThis.document = panel?.ownerDocument ?? { addEventListener() {}, removeEventListener() {}, hidden: false }
  t.after(() => { globalThis.document = old })
  api.storeDateEnabled(false)
  api.writeStoredWorkspaces('/vault', items, 'a', 'paper', { pinnedIds: split ? ['a', 'b'] : [] })
  const requests = []
  runner.connect(async (_channel, endpoint, payload, signal) => {
    requests.push({ endpoint, payload, signal })
    if (endpoint === 'state') return { ok: true, value: { configured: true, revision: '1', notes: fixtureNotes, jobs: [], settings } }
    if (endpoint === 'searchNotes') {
      if (search) return search(payload)
      return { ok: true, value: { matches: payload.paths.filter((path) => /^memo$/i.test(payload.query.trim()) && path.endsWith('/body.md')) } }
    }
    return { ok: true, value: { body: '正文', blocks: [] } }
  })
  const render = () => captureNodes(runner.render(api.components.StickyNotesPanel, { t: tUi }, (root) => {
    if (panel) root.props.ref.current = panel
  }))
  render(); await flush(); render(); await flush()
  return { runner, render, requests }
}

function pane(nodes, id) { return nodes.find(({ props }) => props['data-wall-workspace'] === id) }
function paneTitles(nodes, id) { return captureNodes(pane(nodes, id)).filter(({ type }) => type.name?.startsWith('NoteCard')).map(({ props }) => props.note.title) }
function inputIn(nodes) { return findClass(expand(component(nodes, 'SearchBar')), 'SN_searchInput') }
function typeSearch(nodes, value) { inputIn(nodes).props.onChange({ target: { value } }) }
function toggle(nodes) { expand(component(nodes, 'SearchToggle'))[0].props.onClick() }

function menuButton(nodes, menu, label) {
  return captureNodes(findClass(nodes, menu)).find(({ props }) => props['aria-label'] === label)
}

test('双视图分别搜索标题与全文，切换焦点跟随计数和顶栏偏好，重进保留筛选', async (t) => {
  const { runner, render, requests } = await setup(t, { split: true })
  let nodes = render()
  const actions = findClass(nodes, 'SN_headActions').children
  assert.equal(actions.at(-2).type.name, 'SearchToggle')
  assert.equal(actions.at(-1).props['aria-label'], 'Settings')
  const icon = (button) => expand(button.children[0])[0].props
  const searchIcon = icon(expand(actions.at(-2))[0]);
  assert.equal(searchIcon.width, icon(actions.at(-1)).width)
  assert.equal(searchIcon.strokeWidth, 1.5)
  toggle(nodes)
  nodes = render()
  assert.equal(expand(component(nodes, 'SearchToggle'))[0].props['data-active'], 'true')
  assert.ok(inputIn(captureNodes(pane(nodes, 'a'))))
  assert.equal(component(captureNodes(pane(nodes, 'b')), 'SearchBar'), undefined)
  typeSearch(nodes, 'mEmO')
  assert.deepEqual(paneTitles(render(), 'a'), ['Memo title'], '输入事件立刻命中标题，不等 Host 回包')
  await flush()
  nodes = render()
  assert.deepEqual(paneTitles(nodes, 'a'), ['Memo title', 'Body match'])
  assert.equal(readText(findClass(nodes, 'SN_searchCount')), 'Found 2 of 3 notes')
  const bodyQuery = requests.find(({ endpoint }) => endpoint === 'searchNotes').payload
  assert.deepEqual(bodyQuery.paths, ['/vault/a/body.md', '/vault/a/sub/old.md'])

  menuButton(nodes, 'SN_headActions', 'Sort').props.onClick({ detail: 1 })
  nodes = render()
  const sortMenu = findClass(nodes, 'SN_sortMenu')
  captureNodes(sortMenu).find((node) => readText(node) === en['sort.createdAsc'] && node.type === 'button').props.onClick({ detail: 1 })
  nodes = render(); await flush(); nodes = render()
  assert.deepEqual(paneTitles(nodes, 'a'), ['Body match', 'Memo title'])
  pane(nodes, 'b').props.onFocusCapture()
  nodes = render()
  assert.deepEqual(paneTitles(nodes, 'b'), ['Green', 'Blue'], 'B 未继承 A 的排序')
  assert.equal(readText(findClass(nodes, 'SN_count')), '2 notes')
  toggle(nodes)
  nodes = render()
  typeSearch(captureNodes(pane(nodes, 'b')), 'green')
  render(); await flush()
  nodes = render()
  assert.equal(readText(findClass(nodes, 'SN_searchCount')), 'Found 1 of 2 notes')
  assert.deepEqual(paneTitles(nodes, 'b'), ['Green'])
  assert.deepEqual(paneTitles(nodes, 'a'), ['Body match', 'Memo title'])
  findClass(nodes, 'SN_searchCount').props.onClick()
  nodes = render()
  assert.deepEqual(paneTitles(nodes, 'b'), ['Green', 'Blue'])
  assert.equal(inputIn(captureNodes(pane(nodes, 'b'))).props.value, '')
  pane(nodes, 'a').props.onFocusCapture()
  nodes = render()
  toggle(nodes) // 收起停止过滤，仍记住关键词。
  nodes = render()
  assert.deepEqual(paneTitles(nodes, 'a'), ['Older', 'Body match', 'Memo title'])
  assert.equal(component(captureNodes(pane(nodes, 'a')), 'SearchBar'), undefined)
  assert.ok(inputIn(captureNodes(pane(nodes, 'b'))))
  runner.unmount()
  render(); await flush(); nodes = render()
  assert.deepEqual(paneTitles(nodes, 'a'), ['Older', 'Body match', 'Memo title'])
  toggle(nodes)
  assert.equal(inputIn(captureNodes(pane(render(), 'a'))).props.value, 'mEmO')
})

test('单视图输入无需提交，旧请求取消；Zen 在加号同一行复用当前工作区的搜索', async (t) => {
  const stale = deferred()
  const { render, requests } = await setup(t, { search: ({ query }) => query === 'memo' ? stale.promise : { ok: true, value: { matches: [] } } })
  toggle(render())
  let nodes = render()
  typeSearch(nodes, 'memo')
  assert.deepEqual(paneTitles(render(), 'a'), ['Memo title'])
  const first = requests.find(({ endpoint }) => endpoint === 'searchNotes')
  typeSearch(render(), 'absent')
  render(); await flush()
  assert.equal(first.signal.aborted, true)
  stale.resolve({ ok: true, value: { matches: ['/vault/a/body.md'] } })
  await flush()
  nodes = render()
  assert.deepEqual(paneTitles(nodes, 'a'), [])
  assert.equal(readText(findClass(nodes, 'SN_searchCount')), 'Found 0 of 3 notes')
  assert.equal(component(nodes, 'CenterState').props.title, 'No matching notes')
  component(nodes, 'WorkspaceBar').props.onToggleZen()
  nodes = render()
  assert.equal(component(nodes, 'SearchToggle'), undefined, 'Zen 不重复显示顶栏开关')
  const list = expand(component(nodes, 'ZenWorkspaceList'))
  const toolbar = findClass(list, 'SN_zenToolbar')
  const [plus, searchGroup] = toolbar.children
  assert.equal(plus.props.className, 'SN_iconBtn SN_zenNew', '加号在搜索左侧，不移动到末尾')
  assert.equal(searchGroup.props.className, 'SN_zenSearch')
  assert.equal(searchGroup.props['data-open'], 'true')
  const [zenToggle, bar] = searchGroup.children
  const toggleButton = expand(zenToggle)[0]
  assert.equal(toggleButton.props['aria-pressed'], true)
  assert.equal(toggleButton.props['data-active'], undefined, 'Zen 不使用通用按钮的紫色底')
  const plusIcon = expand(plus.children[0])[0]
  const searchIcon = expand(toggleButton.children[0])[0]
  assert.equal(plusIcon.props.width, searchIcon.props.width)
  assert.equal(plusIcon.children[0].props.strokeWidth, searchIcon.props.strokeWidth)
  assert.equal(expand(bar)[0].props.className, 'SN_searchInline')
  assert.equal(component(expand(bar), 'SearchIcon'), undefined, '输入区域不再重复放置放大镜')
  assert.equal(inputIn(captureNodes(searchGroup)).props.value, 'absent')
  findClass(expand(bar), 'SN_searchClear').props.onClick()
  assert.equal(expand(component(render(), 'ZenWorkspaceList')).filter(({ props }) => props.className === 'SN_zenRow').length, 3)
})

test('Zen 搜索失焦时空输入或纯空白会收起，普通视图不自动收起', async (t) => {
  const { render } = await setup(t)
  toggle(render())
  let nodes = render()
  assert.equal(inputIn(nodes).props.onBlur, undefined)
  component(nodes, 'WorkspaceBar').props.onToggleZen()
  const zen = () => expand(component(render(), 'ZenWorkspaceList'))
  const blur = (value) => inputIn(zen()).props.onBlur({ currentTarget: { value } })
  const isOpen = () => findClass(zen(), 'SN_zenSearch').props['data-open'] === 'true'

  blur('')
  assert.equal(isOpen(), false)
  assert.equal(component(zen(), 'SearchBar'), undefined)

  toggle(zen())
  typeSearch(zen(), '  \u3000 ')
  assert.equal(isOpen(), true, '输入空格时仍可继续输入')
  blur('  \u3000 ')
  assert.equal(isOpen(), false)
  toggle(zen())
  assert.equal(inputIn(zen()).props.value, '')

  typeSearch(zen(), ' memo ')
  render()
  blur(' memo ')
  await flush()
  assert.equal(isOpen(), true)
  assert.equal(inputIn(zen()).props.value, ' memo ')
  assert.equal(readText(findClass(render(), 'SN_searchCount')), 'Found 2 of 3 notes')

  typeSearch(zen(), '')
  const button = expand(component(zen(), 'SearchToggle'))[0]
  let prevented = false
  button.props.onMouseDown({ button: 0, preventDefault() { prevented = true } })
  assert.equal(prevented, true, '点击已展开的放大镜时避免先失焦、再被点击重新展开')
  button.props.onClick()
  assert.equal(isOpen(), false)
})

test('分屏中的日期和子目录开关分别作用于当前工作空间', async (t) => {
  const { render, runner, requests } = await setup(t, { split: true })
  let nodes = render()
  findClass(nodes, 'SN_dateGroup').children[0].props.onClick()
  nodes = render()
  assert.deepEqual(paneTitles(nodes, 'a'), ['Memo title', 'Body match'])
  assert.deepEqual(paneTitles(nodes, 'b'), ['Green', 'Blue'])
  findClass(nodes, 'SN_dateGroup').children[0].props.onClick()
  nodes = render()
  menuButton(nodes, 'SN_headActions', en['panel.subfolders']).props.onClick()
  nodes = render()
  assert.deepEqual(paneTitles(nodes, 'a'), ['Memo title', 'Body match'])
  assert.ok(menuButton(nodes, 'SN_headActions', en['panel.topOnly']))
  pane(nodes, 'b').props.onFocusCapture()
  nodes = render()
  assert.ok(menuButton(nodes, 'SN_headActions', en['panel.subfolders']))
  assert.deepEqual(paneTitles(nodes, 'b'), ['Green', 'Blue'])
  assert.equal(requests.some(({ endpoint }) => endpoint === 'saveSettings'), false, '自定义空间不会改主空间配置')
  runner.unmount(); render(); await flush(); nodes = render()
  assert.deepEqual(paneTitles(nodes, 'a'), ['Memo title', 'Body match'])
})

test('搜索范围不受首屏分页限制；正文请求失败时可从计数处重试', async (t) => {
  const fixtureNotes = Array.from({ length: 70 }, (_, i) => ({
    path: `/vault/a/${i}.md`, relPath: `a/${i}.md`, title: `Note ${i}`, created: baseTime - i,
  }))
  const last = fixtureNotes.at(-1)
  let fail = true
  const { render, requests } = await setup(t, { fixtureNotes, search: ({ paths }) => {
    if (fail) { fail = false; return { ok: false, error: { code: 'failed', message: 'test error' } } }
    return { ok: true, value: { matches: paths.includes(last.path) ? [last.path] : [] } }
  } })
  assert.equal(paneTitles(render(), 'a').length, 50)
  toggle(render())
  typeSearch(render(), 'keyword')
  render(); await flush()
  let nodes = render()
  const errorCount = findClass(nodes, 'SN_searchCount')
  assert.equal(readText(errorCount), 'Search failed · 70 notes')
  assert.equal(component(nodes, 'CenterState').props.title, 'Could not search note bodies')
  errorCount.props.onClick()
  render(); await flush(); nodes = render()
  assert.equal(readText(findClass(nodes, 'SN_searchCount')), 'Found 1 of 70 notes')
  assert.deepEqual(paneTitles(nodes, 'a'), [last.title])
  assert.deepEqual(requests.filter(({ endpoint }) => endpoint === 'searchNotes').map(({ payload }) => payload.paths.length), [64, 64, 6])
})


test('中文搜索计数显示命中数和总数，点击仍清除关键词', async (t) => {
  const { render } = await setup(t, { tUi: translator(zh) })
  toggle(render())
  typeSearch(render(), 'memo')
  const pending = findClass(render(), 'SN_searchCount')
  assert.equal(readText(pending), '正在搜索，共3张')
  await flush()
  const count = findClass(render(), 'SN_searchCount')
  assert.equal(readText(count), '搜索到2张，共3张')
  count.props.onClick()
  assert.equal(readText(findClass(render(), 'SN_count')), '3 张便签')
})


test('Cmd/Ctrl+F 切换当前空间搜索栏，浮层开关保留滚动位置', async (t) => {
  let keyDown, focusCount = 0
  const doc = {
    body: {}, hidden: false,
    addEventListener(type, callback, capture) { if (type === 'keydown' && capture === true) keyDown = callback },
    removeEventListener(type, callback) { if (type === 'keydown' && callback === keyDown) keyDown = null },
  }
  const panel = { ownerDocument: doc, contains: (target) => target === panel, getClientRects: () => [1], querySelector: () => null }
  const { render } = await setup(t, { split: true, panel })
  const right = () => captureNodes(pane(render(), 'b'))
  pane(render(), 'b').props.onFocusCapture()
  const wallRef = findClass(right(), 'SN_wall').props.ref
  const scroll = { scrollTop: 120, scrollTo({ top }) { this.scrollTop = top } }
  wallRef.current = scroll
  const press = (modifiers = { metaKey: true }, target = panel) => {
    let prevented = false
    keyDown?.({ key: 'f', target, ...modifiers, preventDefault() { prevented = true }, stopPropagation() {} })
    return prevented
  }
  const input = { focus(options) { assert.deepEqual(options, { preventScroll: true }); focusCount++ } }
  assert.equal(press({ metaKey: true }, {}), false, '焦点在其他宿主区域时不拦截')
  assert.equal(press({ metaKey: true, isComposing: true }), false)
  assert.equal(press(), true)
  inputIn(right()).props.ref(input)
  assert.equal(focusCount, 1)
  assert.ok(findClass(right(), 'SN_wallSearchDock'))
  assert.equal(component(captureNodes(pane(render(), 'a')), 'SearchBar'), undefined)
  assert.equal(findClass(right(), 'SN_wall').props.ref, wallRef)
  assert.equal(scroll.scrollTop, 120)

  typeSearch(right(), 'Green')
  assert.equal(inputIn(right()).props.value, 'Green')
  assert.equal(press({ ctrlKey: true }), true)
  assert.equal(findClass(right(), 'SN_wallSearchDock'), undefined, '已展开时快捷键收起搜索栏')
  assert.equal(component(right(), 'SearchBar'), undefined)
  assert.equal(press(), true)
  assert.ok(findClass(right(), 'SN_wallSearchDock'), '再按一次重新展开')
  assert.equal(inputIn(right()).props.value, 'Green', '收起再展开保留关键词')
  inputIn(right()).props.ref(input)
  assert.equal(focusCount, 2, '重新展开时聚焦输入框')
  findClass(render(), 'SN_headActions').children.at(-1).props.onClick()
  render()
  assert.equal(press(), false, '打开设置后保留宿主快捷键行为')
})
