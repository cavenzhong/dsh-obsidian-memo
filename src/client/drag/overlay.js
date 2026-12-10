/** 渲染缩略拖拽浮层并绑定动画控制器。 */
import { ActionIcon, NoteGlyphIcon } from '../components/icons.js';
import { cardDragLayout, createCardDragMotion, iconDragLayout } from './motion.js';
import { React, ReactDOM, h } from '../react.js';
import { DEFAULT_NOTE_COLOR } from '../styles/tokens.js';
import { NoteCard } from '../wall/note-card.js';

function actionIconKind(action) {
  return action === 'workspace' ? 'move' : action === 'host' ? 'deepseek' : action;
}

function paperVars(note, paper) {
  const light = paper?.light || note.color || DEFAULT_NOTE_COLOR;
  return { '--sn-stack-paper': light, '--sn-stack-paper-dark': paper?.dark || note.darkColor || light };
}

function CardDragOverlay({ note, stack = [], count = 1, allArchived = note.archived, point, action, workspaceLabel, paper, t, motionRef, zen = false }) {
  const layerRef = React.useRef(null);
  React.useLayoutEffect(() => {
    if (!layerRef.current || !motionRef) return undefined;
    const motion = createCardDragMotion(layerRef.current, point, { iconOnly: zen });
    motionRef.current = motion;
    return () => { motion.dispose(); if (motionRef.current === motion) motionRef.current = null; };
  }, [point, motionRef, zen]);
  const text = action === 'archive'
    ? t(allArchived ? 'drag.releaseUnarchive' : 'drag.releaseArchive')
    : action === 'workspace'
      ? t('drag.releaseWorkspace', { label: workspaceLabel || '' })
      : action === 'host'
      ? t('drag.releaseHostWorkspace', { label: workspaceLabel || '' })
      : action === 'deepseek'
        ? t('drag.releaseDeepSeek')
        : action === 'delete' ? t('drag.release') : '';
  // 初始定位只交给 React 一次；后续移动/停靠/窗口缩放由同一个 motion 持有。
  const layout = React.useMemo(() => (zen ? iconDragLayout : cardDragLayout)(point, { width: window.innerWidth || 1024, height: window.innerHeight || 768 }), [point, zen]);
  const preview = React.useMemo(() => h(NoteCard, { note, emojis: [], paper: paper, drawerOpen: true, preview: true, actions: { current: { t } } }), [note, t, paper]);
  const layer = h('div', {
    className: 'SN_dragLayer', ref: layerRef, 'aria-hidden': 'true', 'data-zen': zen ? 'true' : undefined,
    'data-multiple': count > 1 ? 'true' : undefined,
    style: { transform: 'translate3d(' + layout.left + 'px,' + layout.top + 'px,0)', width: layout.previewWidth + 'px', height: layout.previewHeight + 'px', '--sn-drag-hint-width': layout.hintWidth + 'px',
      ...paperVars(note, paper) },
  },
    stack.map(({ note: sheet, paper: sheetPaper }, index) => h('div', {
      key: sheet.path, className: 'SN_dragStackSheet', 'data-depth': String(index + 1), style: paperVars(sheet, sheetPaper),
    })).reverse(),
    zen ? h('div', { className: 'SN_dragZenGlyph' }, h(NoteGlyphIcon, null))
      : h('div', { className: 'SN_dragPreview', style: { width: layout.width + 'px', height: layout.height + 'px', transform: 'scale(' + layout.scale + ')' } },
        preview,
      ),
    count > 1 ? h('span', { className: 'SN_dragCount' }, count) : null,
    (!zen || action === 'host') && text ? h('div', { className: 'SN_dragFollow', 'data-action': action }, h(ActionIcon, { kind: actionIconKind(action), size: 15 }), h('span', null, text)) : null,
  );
  return typeof document !== 'undefined' && document.body ? ReactDOM.createPortal(layer, document.body) : layer;
}

export { CardDragOverlay };
