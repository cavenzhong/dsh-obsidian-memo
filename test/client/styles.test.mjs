import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient } from '../../test-support/client.mjs'

test('样式模块：基础布局和主题变量随组合样式注入，HMR 替换旧样式，卸载移除', (t) => {
  const { mod } = loadClient(t), cleanups = [], tags = []
  const previous = globalThis.document
  let removed = 0
  const head = {
    appendChild(tag) { tag.parentNode = head; tags.push(tag) },
    removeChild(tag) { tag.parentNode = null; removed++ },
  }
  const stale = { parentNode: head }
  globalThis.document = {
    head,
    querySelector: () => stale,
    createElement: () => ({ dataset: {} }),
  }
  t.after(() => {
    for (const cleanup of cleanups) cleanup()
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  mod.apply({
    connection: {},
    locale: { register() {}, bind: () => (key) => key },
    slots: { inject() {} },
    effect(fn) { const cleanup = fn(); if (typeof cleanup === 'function') cleanups.push(cleanup) },
  })
  assert.equal(removed, 1)
  assert.equal(tags.length, 1)
  const css = tags[0].textContent
  assert.match(css, /\.SN_taskCheck\{[^}]*width:22px;height:22px[^}]*cursor:grab/)
  assert.match(css, /\.SN_taskCheckIcon\{width:14px;height:14px[^}]*pointer-events:none/)
  assert.match(css, /\.SN_taskCheck\[data-checked='true'\]>\.SN_taskCheckIcon\{background:var\(--sn-accent\);border-color:var\(--sn-accent\);color:#fff\}/)
  assert.match(css, /\.SN_blockLi:hover>\.SN_taskGrip,\.SN_taskGrip:focus-visible\{opacity:\.6\}/)
  assert.match(css, /\[data-list-dragging='true'\]\{[^}]*background-image:linear-gradient\(/)
  assert.match(css, /\.SN_blockLi\[data-list-drag-source='true'\]>\.SN_taskGrip\{opacity:1;cursor:grabbing\}/)
  assert.match(css, /\.SN_noteDrawerHeadActions\{[^}]*flex-direction:column/)
  assert.match(css, /\.SN_settingsBeta\{position:absolute;inset-block-start:-5px;inset-inline-end:3px/)
  assert.match(css, /\.SN_panel\{--sn-serif:[^}]+--sn-sans:[^}]+display:flex;flex-direction:column;height:100%/)
  assert.match(css, /--sn-ink-title:#2b2620/)
  assert.match(css, /grid-template-columns:minmax\(0,1fr\) minmax\(0,2fr\)/, 'Zen 使用左三分之一列表、右三分之二正文')
  assert.match(css, /\.SN_zenRow\{[^}]*font-family:SimSun,[^}]*font-weight:700/ , 'Zen 标题使用宋体加粗')
  assert.match(css, /\.SN_zenRowTitle\{[^}]*white-space:normal[^}]*overflow-wrap:anywhere/ , 'Zen 标题允许完整换行')
  assert.match(css, /\.SN_zenDivider\{[^}]*cursor:col-resize/ , 'Zen 分隔线支持拖动')
  assert.match(css, /\.SN_workspaceContent\{position:relative;flex:1\}/, '浮动搜索以各自便签墙为定位边界')
  assert.match(css, /\.SN_wallSearchDock\{[^}]*--sn-search-gutter:22px;[^}]*position:absolute;top:0;inset-inline:0;[^}]*padding:10px var\(--sn-search-gutter\)[^}]*pointer-events:none/, '搜索框沿用原有留白横跨便签墙，浮层渐变不截获指针')
  assert.match(css, /\.SN_workspacePanes\[data-split='true'\] \.SN_wallSearchDock\{--sn-search-gutter:clamp\(4px,5%,22px\)\}/, '双视图沿用原有自适应留白')
  assert.match(css, /\.SN_wallSearchDock::before\{[^}]*background:linear-gradient\(to bottom,var\(--sn-search-surface\)/, '浮动搜索保留底色过渡')
  assert.match(css, /\.SN_zenToolbar:has\(\.SN_searchInline\)::after\{[^}]*pointer-events:none;[^}]*linear-gradient\(to bottom,var\(--dsw-alias-bg-base/, 'Zen 搜索渐变沿用当前主题且不截获鼠标')
  assert.match(css, /\.SN_headActions \.SN_iconBtn\[data-active='true'\]\{color:var\(--sn-accent\);background:transparent\}/)
  assert.match(css, /\.SN_wsTool\[data-active='true'\]\{color:var\(--sn-accent\);background:transparent\}/)
  assert.match(css, /\.SN_capture\{[^}]*max-height:var\(--sn-capture-max-height,100%\)[^}]*grid-template-rows:minmax\(0,1fr\) auto/)
  const inlineHint = String.raw`\.SN_capture:is\(\[data-empty='true'\],\[data-inline-hint\]\)`
  assert.match(css, new RegExp(inlineHint + String.raw`\{grid-template-columns:auto minmax\(0,1fr\) auto auto;grid-template-rows:minmax\(0,1fr\)\}`))
  assert.match(css, new RegExp(inlineHint + String.raw` > \.SN_captureFooter\{grid-area:1/3;align-self:center;[^}]*flex-wrap:nowrap`))
  assert.match(css, new RegExp(inlineHint + String.raw` > \.SN_captureSend\{grid-area:1/4\}`))
  assert.match(css, new RegExp(inlineHint + String.raw` > :is\(\.SN_captureAttach,\.SN_captureSend\)\{align-self:center\}`))
  assert.match(css, /\.SN_captureTitleRow:only-child\{margin-block:auto\}/)
  assert.match(css, /\.SN_captureFields\{grid-area:1\/2;align-self:stretch;[^}]*min-height:0[^}]*overflow-y:auto/)
  assert.match(css, /\.SN_captureFooter\{grid-area:2\/1\/3\/-1;[^}]*margin-inline:calc\(var\(--sn-capture-button\) \+ var\(--sn-capture-gap\)\)/)
  assert.match(css, /@supports \(field-sizing:content\)\{\s*\.SN_captureTitle,\.SN_captureBody\{field-sizing:content;height:auto\}/)
  assert.match(css, /body\[data-ds-dark-theme\]/)
  assert.match(css, /body\[data-ds-dark-theme\] \.SN_drawerFoot \.SN_primaryBtn\{[^}]*background:var\(--sn-accent,#A78BFA\);color:#21182e\}/)
  assert.match(css, /body\[data-ds-dark-theme\] \.SN_drawerFoot \.SN_primaryBtn:disabled\{opacity:\.72\}/)
  assert.match(css, /\.SN_headActions\{position:relative/ , '日期和排序菜单对齐整个操作区，窄栏不遮住排序选项')
  assert.doesNotMatch(css, /\.SN_sortWrap\{[^}]*position:relative/)
  assert.match(css, /\.SN_headerMenuBridge\{[^}]*top:100%;right:0[^}]*padding-top:6px/, '菜单外层接住按钮下方的空隙')
  assert.match(css, /\.SN_headerMenuBridge>\.SN_sortMenu\{[^}]*animation-name:SN_fadeIn/, '入场动画不移动菜单命中区')
  assert.match(css, /\.SN_cardActions::before\{[^}]*inset:-26px 0 0[^}]*pointer-events:none[^}]*var\(--sn-note-bg\) calc\(100% - 32px\)/, '浅深主题共用上延渐变，不截获鼠标')
  assert.match(css, /\[role="menu"\] div:has\(> button\[role="menuitem"\]:disabled > span:last-child:empty\) > button\[role="menuitem"\]\{display:none\}/, '会话更多菜单只留下分割线，不显示占位按钮')
  assert.match(css, /\.SN_captureHead\{[^}]*text-align:left/, '保存弹窗头部显式左对齐')
  assert.match(css, /\.SN_dshCaptureHint\{[^}]*text-align:left/, '说明文案左对齐，不跟随其它段落右对齐')
  assert.match(css, /\.SN_dshCapturePreview\{[^}]*flex-direction:column[^}]*border-radius:10px/, '便签预览独立成卡片')
  assert.match(css, /\.SN_captureFoot\{[^}]*grid-template-columns:minmax\(0,3fr\) minmax\(0,2fr\)/, '保存与取消同排、宽度 3:2')
  assert.match(css, /\.SN_captureFoot \.SN_primaryBtn\{[^}]*background:var\(--sn-accent/, '保存使用主题紫色')

  assert.ok(css.indexOf('.SN_captureDock{') < css.indexOf('.SN_noteDrawer{'))
  for (const cleanup of cleanups.splice(0)) cleanup()
  assert.equal(removed, 2)
  assert.equal(tags[0].parentNode, null)
})
