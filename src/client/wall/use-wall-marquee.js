import { React } from '../react.js';
import { MAX_SELECTED_NOTES } from './use-note-selection.js';

export function useWallMarquee(onWallMouseDown, onWallClick, select, selected) {
  const gesture = React.useRef(null);
  const frame = React.useRef(null);
  const suppressClick = React.useRef(false);
  const [bounds, setBounds] = React.useState(null);

  function cancelFrame() {
    if (!frame.current) return;
    frame.current.win.cancelAnimationFrame(frame.current.id);
    frame.current = null;
  }
  React.useEffect(() => () => {
    cancelFrame();
    const current = gesture.current;
    gesture.current = null;
    if (current?.wall.hasPointerCapture?.(current.id)) current.wall.releasePointerCapture(current.id);
  }, []);

  function point(wall, event) {
    const rect = wall.getBoundingClientRect();
    return {
      x: wall.scrollLeft + Math.max(0, Math.min(wall.clientWidth, event.clientX - rect.left - (wall.clientLeft || 0))),
      y: wall.scrollTop + Math.max(0, Math.min(wall.clientHeight, event.clientY - rect.top - (wall.clientTop || 0))),
    };
  }
  function selectCards(wall, bounds) {
    if (!select) return;
    if (!bounds.width || !bounds.height) { select([]); return; }
    const area = wall.getBoundingClientRect();
    const x = area.left + (wall.clientLeft || 0) - wall.scrollLeft, y = area.top + (wall.clientTop || 0) - wall.scrollTop;
    const hits = new Set();
    for (const card of wall.querySelectorAll?.('.SN_card[data-note-path]:not([data-batch-disabled="true"])') || []) {
      const rect = card.getBoundingClientRect();
      if (rect.left < x + bounds.left + bounds.width && rect.right > x + bounds.left &&
          rect.top < y + bounds.top + bounds.height && rect.bottom > y + bounds.top) hits.add(card.dataset.notePath);
      if (hits.size === MAX_SELECTED_NOTES) break;
    }
    // A marquee is only for groups; ⌘-click can select a single note.
    select(hits.size >= 2 ? hits : []);
  }
  function update(event, current, draw) {
    const { x, y } = point(event.currentTarget, event);
    const dx = x - current.start.x, dy = y - current.start.y;
    if (!current.dragged && Math.hypot(dx, dy) < 4) return;
    current.dragged = true;
    const box = { left: Math.min(x, current.start.x), top: Math.min(y, current.start.y), width: Math.abs(dx), height: Math.abs(dy) };
    if (draw) setBounds(box);
    selectCards(event.currentTarget, box);
  }
  function finish(event, canceled = false) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    gesture.current = null;
    cancelFrame();
    if (!canceled) update(event, current, false);
    suppressClick.current = current.dragged;
    if (canceled) { if (current.dragged) select?.(current.original); }
    else if (!current.dragged) select?.([]);
    setBounds(null);
    if (event.currentTarget.hasPointerCapture?.(current.id)) event.currentTarget.releasePointerCapture(current.id);
  }
  return {
    bounds,
    handlers: {
      onContextMenu(event) { event.preventDefault(); },
      onPointerDown(event) {
        if (event.button === 2) { event.preventDefault(); return; }
        if (!event.isPrimary || event.button !== 0) return;
        suppressClick.current = false;
        const wall = event.currentTarget;
        if (event.pointerType !== 'mouse' || event.target !== wall) return;
        event.preventDefault();
        wall.focus?.({ preventScroll: true });
        wall.setPointerCapture(event.pointerId);
        gesture.current = { id: event.pointerId, wall, start: point(wall, event), dragged: false, original: selected || [] };
        onWallMouseDown?.(event);
      },
      onPointerMove(event) {
        const current = gesture.current;
        if (!current || current.id !== event.pointerId) return;
        const wall = event.currentTarget;
        const win = wall.ownerDocument?.defaultView;
        if (!win?.requestAnimationFrame) { update(event, current, true); return; }
        // Read card geometry at most once per frame, using the latest pointer position.
        current.latest = { currentTarget: wall, clientX: event.clientX, clientY: event.clientY };
        if (!frame.current) {
          frame.current = { win, id: win.requestAnimationFrame(() => {
            frame.current = null;
            if (gesture.current === current) update(current.latest, current, true);
          }) };
        }
      },
      onPointerUp: finish,
      onPointerCancel: (event) => finish(event, true),
      onLostPointerCapture: (event) => finish(event, true),
      onMouseDown(event) {
        if (event.button === 2) { event.preventDefault(); return; }
        onWallMouseDown?.(event);
      },
      onClick(event) {
        if (suppressClick.current && event.detail !== 0) { suppressClick.current = false; return; }
        onWallClick?.(event);
      },
    },
  };
}
