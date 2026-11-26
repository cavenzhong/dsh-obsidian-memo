/** Client wall-rendering regression coverage. */
import test from 'node:test'
import { getTestApi, loadClient, CLIENT_SOURCE, captureNodes } from '../../test-support/client.mjs'
import assert from 'node:assert/strict'

test('浅色和深色便签悬停时细边变白，保留投影', () => {
  for (const selector of ['.SN_card', 'body[data-ds-dark-theme] .SN_card']) {
    const rule = (suffix) => CLIENT_SOURCE.split('\n').find((line) => line.startsWith(`${selector}${suffix}{`)) || ''
    assert.match(rule(''), /box-shadow:[^}]*,0 0 0 \.5px rgba\(/, '未悬停时维持原有细边')
    assert.match(rule(':hover'), /box-shadow:0 [1-9][^}]*rgba\(/, '悬停沿用外投影')
    assert.match(rule(':hover'), /,0 0 0 \.5px #fff\}/, '悬停时换成白色细边')
    assert.match(rule(':focus-visible'), /box-shadow:0 0 0 2px /, '键盘焦点环不变')
  }
})

test('点击只给当前卡片播放轻量缩小回弹，拖拽、预览及减少动态效果不播放', (t) => {
  const { components } = loadClient(t).mod.__test
  const note = { path: '/vault/memo.md' }, opened = [], animations = []
  const props = { note, actions: { current: { t: (key) => key, onOpen: (value) => opened.push(value) } } }
  let reduced = false
  const card = {
    ownerDocument: { defaultView: { matchMedia(query) {
      assert.equal(query, '(prefers-reduced-motion: reduce)')
      return { matches: reduced }
    } } },
    animate(frames, options) { animations.push({ frames, options }) },
  }
  const click = (extra, detail = 1) => components.NoteCard({ ...props, ...extra }).props.onClick({ currentTarget: card, detail })
  click()
  click({}, 2)
  click({ preview: true })
  click({ dragging: true })
  reduced = true
  click()
  assert.deepEqual(opened, [note, note], '减少动态效果不影响打开便签')
  assert.equal(animations.length, 1)
  assert.deepEqual(animations[0].frames.map((frame) => Number(frame.scale)), [1, .965, 1])
  assert.equal(animations[0].options.duration, 150)
})

test('client __test：便签墙首屏 50 张，触底每次再补 50 张（不超过总数）', (t) => {
  const api = getTestApi(loadClient(t).mod)
  assert.equal(api.WALL_PAGE_SIZE, 50, '首屏/每批应为 50 张')
  assert.equal(api.nextVisibleCount(50, 120), 100)
  assert.equal(api.nextVisibleCount(100, 120), 120)
  // 已经到头 / 总数更少：不再增加
  assert.equal(api.nextVisibleCount(120, 120), 120)
  assert.equal(api.nextVisibleCount(50, 12), 12)
  assert.equal(api.nextVisibleCount(0, 120), 50)
  // 非法输入不抛错，按 0 / 50 处理
  assert.equal(api.nextVisibleCount(undefined, 120), 50)
  assert.equal(api.nextVisibleCount(50, undefined), 50)
  assert.equal(api.nextVisibleCount(50, 120, 10), 60)
})

test('标题、正文共享剩余高度；没有正文时不保留摘要位，评论与图片排在文字区下方', (t) => {
  const { components } = loadClient(t).mod.__test
  const render = (excerpt, images = []) => components.NoteCard({
    note: {
      path: 'a.md', title: '可以展开的便签标题', excerpt, images,
      commentGroups: [{ emoji: '😈', label: '毒舌', count: 2 }],
    },
    actions: { current: { t: (key) => key } },
  })
  const classNames = (node) => node.children.filter(Boolean).filter((child) => child.props.className !== 'SN_cardQuoteMark').map((child) => child.props.className)
  for (const images of [[], [{ source: 'cover.png' }]]) {
    for (const body of ['', '一段正文']) {
      const card = render(body, images)
      const nodes = captureNodes(card)
      const clip = nodes.find((node) => node.props.className === 'SN_cardClip')
      const text = nodes.find((node) => node.props.className === 'SN_cardText')
      assert.equal(card.props['data-body'], String(Boolean(body)))
      assert.equal(card.props['data-title-only'], !body && !images.length ? 'true' : undefined, '仅标题状态忽略标签和评论等 meta')
      assert.equal(card.props['data-images'], String(Boolean(images.length)))
      assert.deepEqual(classNames(text), body ? ['SN_cardHead', 'SN_cardExcerptSlot'] : ['SN_cardHead'])
      assert.deepEqual(classNames(clip).slice(0, images.length ? 3 : 2), images.length
        ? ['SN_cardText', 'SN_cardComments', 'SN_cardImages'] : ['SN_cardText', 'SN_cardComments'])
      assert.equal(nodes.some((node) => node.props.className === 'SN_cardExcerpt'), Boolean(body))
    }
  }
  assert.doesNotMatch(CLIENT_SOURCE, /card\.noExcerpt|暂无正文/)
  assert.match(CLIENT_SOURCE, /\.SN_card\[data-images='false'\]\[data-body='true'\] \.SN_cardText\{margin-bottom:14px\}/,
    '额外留白在文字区内部预算中，不应抬高评论条')
})

test('仅纯图卡片铺满；有正文、仅含代码等无摘要正文和无图卡片沿用原布局', (t) => {
  const { components } = loadClient(t).mod.__test
  const actions = { current: { t: (key, params) => key === 'card.moreImages' ? `＋${params.count}` : key } }
  const images = ['https://example.com/first.png', 'second.png', 'third.png', 'fourth.png'].map((source) => ({ source }))
  for (const [excerpt, imageCount, imageOnly, fills] of [
    ['', 1, true, true], ['', 2, true, true], ['', 3, true, true], ['', 5, true, true],
    ['正文', 5, false, false], ['', 1, false, false], ['正文', 0, undefined, false],
    ['', 0, undefined, false], ['', 1, undefined, true],
  ]) {
    const note = { path: '/vault/note.md', title: '带图便签', excerpt, imageCount, imageOnly, images: images.slice(0, imageCount) }
    const card = components.NoteCard({ note, actions, hoverActive: true })
    const nodes = captureNodes(card)
    const gallery = nodes.find((node) => node.props.className === 'SN_cardImages')
    const thumbs = captureNodes(gallery).filter((node) => node.type === components.CardThumb)
    const badge = captureNodes(gallery).find((node) => node.props.className === 'SN_moreImages')
    assert.equal(card.props['data-menu'], 'true')
    assert.equal(card.props['data-body'], String(Boolean(excerpt)))
    assert.equal(card.props['data-image-only'], fills ? 'true' : undefined)
    assert.deepEqual(thumbs.map((node) => node.props.image), images.slice(0, Math.min(3, imageCount)))
    assert.equal(badge?.children[0], imageCount > 3 ? '＋2' : undefined)
  }
  assert.match(CLIENT_SOURCE, /^\.SN_cardClip\{--sn-card-gap:6px;[^}]*gap:var\(--sn-card-gap\);padding:14px 15px/m)
  assert.match(CLIENT_SOURCE, /^\.SN_cardTitleText\{[^}]*text-align:justify;text-align-last:left\}/m, '标题多行两端对齐，末行仍左对齐')
  assert.match(CLIENT_SOURCE, /\.SN_card\[data-images='true'\]:not\(\[data-image-only='true'\]\) \.SN_cardClip\{[^}]*padding:10px 15px\}/)
  assert.match(CLIENT_SOURCE, /^\.SN_cardImages\{[^}]*margin-bottom:6px;align-self:flex-start/m)
  assert.match(CLIENT_SOURCE, /^\.SN_thumb\{[^}]*width:64px;height:64px;border-radius:7px/m)
  assert.match(CLIENT_SOURCE, /^\.SN_moreImages\{flex:none;/m)
  const fills = String.raw`\.SN_card\[data-image-only='true'\] `
  assert.match(CLIENT_SOURCE, new RegExp(fills + String.raw`\.SN_cardText\{flex:none;container-type:normal\}`))
  assert.match(CLIENT_SOURCE, new RegExp(fills + String.raw`\.SN_cardImages\{[^}]*flex:1 1 0;align-items:stretch;align-self:stretch;gap:8px;[^}]*margin-bottom:0\}`))
  assert.match(CLIENT_SOURCE, new RegExp(fills + String.raw`\.SN_thumb\{flex:1 1 0;width:auto;height:auto`))
  assert.doesNotMatch(CLIENT_SOURCE, new RegExp(fills + String.raw`\.SN_thumb\{[^}]*border-radius:0`))
  assert.match(CLIENT_SOURCE, new RegExp(fills + String.raw`\.SN_thumbImg\{[^}]*object-position:center top\}`))
  assert.match(CLIENT_SOURCE, new RegExp(fills + String.raw`\.SN_moreImages\{position:absolute;inset-inline-end:8px;inset-block-end:8px`))
  const titleOnly = captureNodes(components.NoteCard({ note: { title: '标题' }, actions, hoverActive: false }))
  const quote = titleOnly.find((node) => node.props.className === 'SN_cardQuoteMark')
  assert.equal(quote.type, 'svg')
  assert.equal(captureNodes(quote).filter((node) => node.type === 'path').length, 2, '水印由两个一致的闭引号形状组成')
  assert.match(CLIENT_SOURCE, /\.SN_cardQuoteMark\{position:absolute;z-index:0;right:6%;bottom:7%;width:28%;[^}]*fill:color-mix\(in srgb,var\(--sn-tag-ink\) 3%,transparent\)/, '引号水印按卡片比例定位，并跟随浅/深纸色变化')
})

test('v0.16 卡片标签：不占标题行，仅随菜单激活显示在右上角', (t) => {
  const api = loadClient(t).mod.__test
  const note = { path: '/vault/note.md', title: '这是一个很长的标题，显示时不应被文件夹标签挤窄', tag: '一个长度较长的文件夹名称/用于/验证叠加显示', comments: [] }
  const actions = { current: { t: (key) => key } }
  const card = api.components.NoteCard({ note, emojis: [], actions, hoverActive: false })
  let nodes = captureNodes(card)
  const tag = nodes.find((node) => node.props.className === 'SN_cardTag')
  const head = nodes.find((node) => node.props.className === 'SN_cardHead')
  assert.equal(card.props['data-menu'], 'false')
  assert.equal(tag.children[0], note.tag)
  assert.deepEqual(head.children.map((node) => node.type), ['h3'])
  assert.match(CLIENT_SOURCE, /\.SN_card\[data-menu='true'\] \.SN_cardTagLayer\{opacity:1/)
  const active = api.components.NoteCard({ note, emojis: [], actions, hoverActive: true })
  assert.equal(active.props['data-menu'], 'true')
  const layer = nodes.find((node) => node.props.className === 'SN_cardTagLayer')
  assert.deepEqual(layer.children, [tag])
  assert.match(CLIENT_SOURCE, /\.SN_cardTagLayer\{[^}]*background:linear-gradient\(to bottom,[^}]*var\(--sn-note-bg\)/)
  assert.match(CLIENT_SOURCE, /\.SN_cardTag,\.SN_noteDrawerTag\{[^}]*color:var\(--sn-tag-ink\);background:var\(--sn-note-bg\)/)
  // 卡片始终是普通箭头；只有工作空间标签在长按拖动时才临时用抓手光标。
  assert.doesNotMatch(CLIENT_SOURCE, /\.SN_card(?:\[[^\]]*\])?\{[^}]*cursor:grabb?ing/)
  assert.doesNotMatch(CLIENT_SOURCE, /\.SN_card(?:\[[^\]]*\])?\{[^}]*cursor:grab[;}]/)
  assert.match(CLIENT_SOURCE, /\.SN_wsTab\[data-dragging='true'\]\{[^}]*cursor:grabbing/, '标签长按拖动时才出现抓手光标')
  assert.match(CLIENT_SOURCE, /\.SN_card\{[^}]*cursor:default/)
  assert.doesNotMatch(CLIENT_SOURCE, /\.SN_card(?:\[[^\]]*\])?\{[^}]*cursor:pointer/)
})

test('卡片预览保留换行和编号，无序列表点及待办只替换标记为等大圆点', (t) => {
  const { components } = loadClient(t).mod.__test
  const note = { path: 'a.md', title: '标题', excerpt: '旧摘要 ☐ 待办 ☑ 完成',
    cardPreview: '第一行中的 ☑ 原样保留\n• 列表项\n3) ☐ 待办\n☑ 完成\n4. 下一项' }
  const render = (patch) => captureNodes(components.NoteCard({
    note: { ...note, ...patch }, actions: { current: { t: (key) => key } },
  })).find((node) => node.props.className === 'SN_cardExcerpt')
  const multiline = render()
  const markers = (node) => captureNodes(node).filter((child) => child.props.className === 'SN_cardMarker')
  const textParts = (node) => node.children.flat().filter((child) => typeof child === 'string')
  assert.deepEqual(textParts(multiline), ['第一行中的 ☑ 原样保留\n', ' 列表项\n3) ', ' 待办\n', ' 完成\n4. 下一项'])
  assert.deepEqual(markers(multiline).map((dot) => dot.props['data-kind']), ['bullet', 'todo', 'done'])
  assert.equal(markers(multiline)[0].props['aria-hidden'], 'true')
  assert.deepEqual(markers(multiline).slice(1).map((dot) => dot.props['aria-label']), ['card.task.todo', 'card.task.done'])
  assert.equal(multiline.props['data-compact'], 'false')
  const withImage = render({ images: [{ source: 'cover.png' }], imageCount: 1 })
  assert.equal(withImage.props['data-compact'], 'true')
  assert.deepEqual(markers(withImage).map((dot) => dot.props['data-kind']), ['todo', 'done'])
  assert.deepEqual(textParts(withImage), ['旧摘要 ', ' 待办 ', ' 完成'])
  assert.deepEqual(render({ excerpt: '纯文本', cardPreview: undefined }).children, ['纯文本'], '旧 Host 向后兼容')
  assert.match(CLIENT_SOURCE, /\.SN_cardExcerpt\[data-compact='false'\]\{white-space:pre-line/)
  assert.match(CLIENT_SOURCE, /\.SN_cardMarker\{[^}]*width:5px;height:5px;[^}]*background:var\(--sn-ink-muted\)/)
  assert.match(CLIENT_SOURCE, /\.SN_cardMarker:is\(\[data-kind='done'\],\[data-kind='todo'\]\)\{background:var\(--sn-accent\)/)
  assert.match(CLIENT_SOURCE, /\.SN_cardMarker\[data-kind='todo'\]\{opacity:\.5\}/)
})

test('v0.16.7 卡片评论：只显示 emoji + label + 加粗条数，不显示正文，点击打开面板', (t) => {
  const api = loadClient(t).mod.__test
  let opened = 0
  const actions = { current: { t: (key) => key, onOpen: () => opened++ } }
  const note = {
    path: 'a.md', title: '标题', excerpt: '',
    commentGroups: [
      { emoji: '😈', label: '毒舌', count: 2 },
      { emoji: '🌱', label: '落地', count: 1 },
      { emoji: '🔍', label: '洞察', count: 3 },
    ],
    comments: [{ emoji: '😈', label: '毒舌', text: '不应显示的评论正文' }],
    images: [],
  }
  const card = api.components.NoteCard({ note, emojis: [], actions, hoverActive: false, drawerOpen: false })
  const nodes = captureNodes(card)
  const groups = nodes.filter((node) => node.props.className === 'SN_cCommentGroup')
  assert.equal(groups.length, 2, '无图最多显示 2 类评论')
  assert.deepEqual(groups.map((group) => group.children.map((node) => node.children[0])), [
    ['😈', '毒舌', '2'],
    ['🌱', '落地', '1'],
  ])
  assert.equal(nodes.some((node) => node.props.className === 'SN_cCommentText'), false)
  assert.equal(nodes.some((node) => node.children.includes('不应显示的评论正文')), false)
  assert.equal(nodes.find((node) => node.props.className === 'SN_cCommentMore').children[0], 'card.moreCommentGroups')
  assert.equal(nodes.find((node) => node.props.className === 'SN_cCommentCount').children[0], '2')
  card.props.onClick({ detail: 1 })
  assert.equal(opened, 1)

  const withImages = api.components.NoteCard({
    note: { ...note, images: [{ source: 'a.png', alt: '', wiki: false }], imageCount: 1 },
    emojis: [], actions, hoverActive: false, drawerOpen: false,
  })
  const imageNodes = captureNodes(withImages)
  assert.equal(imageNodes.filter((node) => node.props.className === 'SN_cCommentGroup').length, 1, '有图时只显示 1 类')
  assert.equal(imageNodes.find((node) => node.props.className === 'SN_cCommentMore').children[0], 'card.moreCommentGroups')
})

test('v0.16.7 cardCommentGroups：优先 Host 汇总，旧 Host 回退按 comments 现算', (t) => {
  const api = getTestApi(loadClient(t).mod)
  assert.deepEqual(api.cardCommentGroups({
    commentGroups: [{ emoji: '😈', label: '毒舌', count: 2 }, { bad: true }, { emoji: '', label: '', count: 4 }],
  }), [{ emoji: '😈', label: '毒舌', count: 2 }])
  assert.deepEqual(api.cardCommentGroups({
    comments: [
      { emoji: '😈', label: '毒舌' },
      { emoji: '😈', label: '毒舌' },
      { emoji: '', label: '笔记' },
    ],
  }), [{ emoji: '😈', label: '毒舌', count: 2 }, { emoji: '', label: '笔记', count: 1 }])
  assert.deepEqual(api.cardCommentGroups(null), [])
})

test('v0.16.8 sortNotes：name-asc 按展示标题排序（文件名模式下与 name 相同）', (t) => {
  const api = getTestApi(loadClient(t).mod)
  const notes = [
    { path: '/1', name: '2026-11-13-1924', title: '乙', created: 1 },
    { path: '/2', name: 'alpha', title: '甲', created: 2 },
  ]
  assert.deepEqual(api.sortNotes(notes, 'name-asc').map((note) => note.path), ['/2', '/1'])
  const filenameMode = [
    { path: '/b', name: '乙', title: '乙', created: 1 },
    { path: '/a', name: '甲', title: '甲', created: 2 },
  ]
  assert.deepEqual(api.sortNotes(filenameMode, 'name-asc').map((note) => note.path), ['/a', '/b'])
})

test('sortNotes：相同创建时间按路径打破平局，正文标题和修改时间不改变排序', (t) => {
  const api = getTestApi(loadClient(t).mod)
  const a = { path: '/a.md', title: 'Z', created: 4, mtime: 5 }
  const b = { path: '/b.md', title: 'B', created: 4, mtime: 10 }
  assert.deepEqual(api.sortNotes([b, a], 'created-desc'), [a, b])
  assert.deepEqual(api.sortNotes([b, a], 'created-asc'), [a, b])
  assert.deepEqual(api.sortNotes([a, b], 'mtime-desc'), [b, a])
})
