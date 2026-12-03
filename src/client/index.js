/** 注册客户端面板、字典与样式；资源随 ctx.effect 卸载。 */
import { PanelIcon, SaveNoteIcon } from './components/icons.js';
import { AnswerCaptureAction, captureSession } from './dsh/capture-entry.js';
import { readDshCaptureEnabled } from './dsh/capture-state.js';
import { NS, PANEL_ID } from './constants.js';
import { en, zh } from './i18n/index.js';
import { StickyNotesPanel } from './panel.js';
import { runtime, setRuntime } from './runtime.js';
import { SidebarWideReporter } from './sidebar-state.js';
import { injectStyles } from './styles/index.js';
import { __test } from './testing.js';

const inject = ['slots', 'locale', 'connection'];

function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh: zh, en: en }), 'sticky-notes: dictionaries');
  ctx.effect(() => injectStyles(), 'sticky-notes: styles');
  const t = ctx.locale.bind(NS);
  setRuntime({ connection: ctx.connection, locale: ctx.locale, t: t, ctx: ctx });
  ctx.effect(() => () => {
    if (runtime && runtime.t === t) setRuntime(null);
  }, 'sticky-notes: runtime');

  // 宿主侧栏折叠状态：无视觉输出，只把 wide 上报给主面板（顶部留白与发送目标用）。
  ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
    name: 'sidebar.footer.action',
    id: 'sticky-notes-sidebar-state',
    order: 100,
  }, SidebarWideReporter));

  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 3,
    locale: NS,
    label: () => t('nav.label'),
  }, PanelIcon));

  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    locale: NS,
  }, StickyNotesPanel));

  // 0.19.3 反向通道：回答操作条与会话「更多」菜单把内容送进便签，再切到本面板选工作空间。
  const openPanel = () => {
    const layout = ctx.get('layout');
    if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(PANEL_ID);
  };
  ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
    name: 'conversation.chat.assistant-actions',
    id: 'sticky-notes-capture-answer',
    order: 30,
    locale: NS,
    inject: () => ({ openPanel }),
  }, AnswerCaptureAction));
  ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
    name: 'contextMenu.icon',
    key: 'sticky-notes.capture',
  }, SaveNoteIcon));

  if (typeof ctx.inject === 'function') {
    ctx.inject(['contextMenus'], (scope) => {
      scope.effect(() => scope.contextMenus.register({
        id: 'sticky-notes.capture-session',
        target: 'sessionHeader',
        order: 50,
        resolve: ({ sessionId }) => readDshCaptureEnabled() ? [
          {
            id: 'capture-session',
            label: t('dsh.capture.sessionAction'),
            icon: { key: 'sticky-notes.capture' },
            failureLabel: t('dsh.capture.readFailed'),
            run: () => captureSession(sessionId, { t, openPanel }),
          },
          // 只为画一条分割线：下面这条空项被插件 CSS 隐藏，只留下 separatorBefore。
          { id: 'capture-session-divider', label: '', separatorBefore: true, disabled: true },
        ] : [],
      }), 'sticky-notes: session header capture')
    })
  }
}

export { inject, apply, NS, PANEL_ID, __test };
