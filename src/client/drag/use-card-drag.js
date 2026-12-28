/** 持有一次拖拽会话；统一 drop/dragend 与取消。 */
import { hostDropTarget, markHostDropTarget } from '../dsh/workspace-drop.js';
import { NOTE_DRAG_TYPE } from './native-card-drag.js';
import { React } from '../react.js';

function useCardDrag({
  aliveRef, moveWorkspaceNote, requestDeepSeek, runArchive, runDelete,
  setDateMenu, setHoverPath, setSortMenu, selectTargets, onBatchDrop, onHostDrop,
  prepareDragPlan,
}) {
  const [dragSession, setDragSession] = React.useState(null);
  const dragSessionRef = React.useRef(null), dragMotionRef = React.useRef(null);
  const leaveTimer = React.useRef(null);
  const dragNote = dragSession?.note || null;

  const [dropTarget, setDropTarget] = React.useState(null);
  const dropAction = dropTarget?.kind || null, dropTargetId = dropTarget?.id || null;

  React.useEffect(() => {
    if (!dragNote) return undefined;
    // 空白墙面也接收本次内部拖放：否则浏览器先执行拒绝拖放的原生回弹，
    // 延迟 dragend 后才轮到自定义回落。操作栏仍先处理 drop，再冒泡到此处。
    let hostRow = null;
    let lastHostTarget = null;
    const mark = (row) => { if (row === hostRow) return; markHostDropTarget(hostRow, false); hostRow = row; markHostDropTarget(hostRow, true); };
    const accept = (event) => {
      const session = dragSessionRef.current;
      if (!session || session.ending || !Array.from(event.dataTransfer?.types || []).includes(NOTE_DRAG_TYPE)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      syncDragModifiers(event);
      const target = session.notes.length === 1 && onHostDrop ? hostDropTarget(event.target) : null;
      lastHostTarget = target;
      mark(target?.row || null);
      if (target) hoverDragAction('host', target.workspaceId, { hostKind: target.kind, sessionId: target.sessionId });
      else setDropTarget(current => current?.kind === 'host' ? null : current);
    };
    const hostDrop = (event) => {
      const session = dragSessionRef.current;
      if (!session || session.ending || session.notes.length !== 1 || !onHostDrop || event.dataTransfer?.getData(NOTE_DRAG_TYPE) !== session.note.path) return;
      const target = hostDropTarget(event.target);
      if (!target) return;
      event.preventDefault(); event.stopPropagation(); mark(null);
      endCardDrag('drop', onHostDrop(session.note, target, finalModifiers(event, session)));
    };
    const leave = (event) => {
      if (hostRow && !hostRow.contains(event.relatedTarget)) {
        lastHostTarget = null;
        mark(null); setDropTarget(current => current?.kind === 'host' ? null : current);
      }
    };
    const end = (event) => {
      mark(null);
      if (event.type === 'drop') {
        if (!Array.from(event.dataTransfer?.types || []).includes(NOTE_DRAG_TYPE)) return;
        event.preventDefault();
      }
      return endCardDrag();
    };
    // macOS Chrome cancels the native drop when Cmd (and sometimes Option) is held,
    // firing dragend with dropEffect "none" instead. The last dragover already saw the
    // modifier and target, so finish the send from the release point.
    const dragEnd = (event) => {
      const session = dragSessionRef.current;
      if (!session || session.ending) return;
      const rememberedHost = lastHostTarget;
      lastHostTarget = null;
      mark(null);
      const modifiers = finalModifiers(event, session);
      if (!modifiers.metaKey && !modifiers.altKey) return;
      if (session.notes.length !== 1) return;
      let target = null;
      const x = Number(event.clientX), y = Number(event.clientY);
      let under = null;
      const hasPoint = Number.isFinite(x) && Number.isFinite(y) && (x !== 0 || y !== 0);
      if (hasPoint && typeof document.elementFromPoint === 'function') {
        try { under = document.elementFromPoint(x, y); } catch { under = null; }
      }
      if (under) {
        const host = hostDropTarget(under);
        if (host) target = { kind: 'host', value: host };
        else {
          const deepseek = under.closest?.('.SN_dropItem[data-action="deepseek"]');
          if (deepseek) target = { kind: 'deepseek', anchor: deepseek };
        }
      }
      // Hover cards/tooltips can sit under the pointer at release; keep the last
      // host resolved by dragover as a fallback when elementFromPoint misses it.
      if (!target && rememberedHost) target = { kind: 'host', value: rememberedHost };
      if (target?.kind === 'host' && onHostDrop) {
        endCardDrag('drop', onHostDrop(session.note, target.value, modifiers));
      } else if (target?.kind === 'deepseek') {
        endCardDrag('drop');
        requestDeepSeek(session.note, target.anchor, modifiers, { attachmentOnly: true });
      }
    };
    const key = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); end(event); return; }
      syncDragModifiers(event);
    };
    const keyUp = (event) => { syncDragModifiers(event); };
    document.addEventListener('dragenter', accept, true);
    document.addEventListener('dragover', accept, true);
    document.addEventListener('drop', hostDrop, true);
    document.addEventListener('dragleave', leave, true);
    document.addEventListener('drop', end);
    document.addEventListener('dragend', dragEnd, true);
    document.addEventListener('keydown', key, true);
    document.addEventListener('keyup', keyUp, true);
    window.addEventListener('blur', end);
    return () => {
      mark(null);
      clearTimeout(leaveTimer.current);
      document.removeEventListener('dragenter', accept, true);
      document.removeEventListener('dragover', accept, true);
      document.removeEventListener('drop', hostDrop, true);
      document.removeEventListener('dragleave', leave, true);
      document.removeEventListener('drop', end);
      document.removeEventListener('dragend', dragEnd, true);
      document.removeEventListener('keydown', key, true); window.removeEventListener('blur', end);
      document.removeEventListener('keyup', keyUp, true);
    };
  }, [Boolean(dragNote)]);

  function dragModifiers(event, previous) {
    const base = previous && typeof previous === 'object' ? previous : {};
    let metaKey = typeof event?.metaKey === 'boolean' ? event.metaKey : Boolean(base.metaKey);
    let altKey = typeof event?.altKey === 'boolean' ? event.altKey : Boolean(base.altKey);
    if (event?.type === 'keydown') {
      if (event.key === 'Meta') metaKey = true;
      if (event.key === 'Alt') altKey = true;
    } else if (event?.type === 'keyup') {
      if (event.key === 'Meta') metaKey = false;
      if (event.key === 'Alt') altKey = false;
    }
    return { metaKey, altKey };
  }

  /** Late drag/drop events may omit a modifier that was tracked during dragover; keep it for the final action. */
  function finalModifiers(event, session) {
    return {
      metaKey: event?.metaKey === true || Boolean(session?.metaKey),
      altKey: event?.altKey === true || Boolean(session?.altKey),
    };
  }

  function syncDragModifiers(event) {
    const session = dragSessionRef.current;
    if (!session || session.ending) return;
    const next = dragModifiers(event, session);
    if (next.metaKey === Boolean(session.metaKey) && next.altKey === Boolean(session.altKey)) return;
    session.metaKey = next.metaKey;
    session.altKey = next.altKey;
    setDragSession(current => current && current.paths === session.paths
      ? { ...current, metaKey: next.metaKey, altKey: next.altKey } : current);
  }

  function endCardDrag(mode = 'return', operation) {
    const session = dragSessionRef.current;
    if (!session || session.ending) return session?.finished || Promise.resolve();
    session.ending = true; clearTimeout(leaveTimer.current);
    const clearSession = () => {
      if (dragSessionRef.current !== session || !aliveRef.current) return;
      dragSessionRef.current = null;
      setDragSession(null); setDropTarget(null);
    };
    if (mode === 'return' && session.notes.length > 1) {
      const finished = dragMotionRef.current?.finish('instant') || Promise.resolve();
      clearSession();
      return finished;
    }
    // drop 与 dragend 共用一次收尾；文件操作并行进行，不先闪回原卡片再移除。
    const animation = dragMotionRef.current?.finish(mode, session.source);
    session.finished = Promise.allSettled([animation, operation]).then(clearSession);
    return session.finished;
  }

  function startCardDrag(note, point, source, modifiers) {
    if (dragSessionRef.current) return false;
    const notes = selectTargets?.(note) || [note];
    const initial = modifiers && typeof modifiers === 'object' ? modifiers : {};
    const session = {
      note, notes, paths: new Set(notes.map(item => item.path)), point, source, ending: false,
      metaKey: Boolean(initial.metaKey), altKey: Boolean(initial.altKey), plan: null,
    };
    dragSessionRef.current = session;
    setDragSession(session); setDropTarget(null); setHoverPath(null);
    setSortMenu(false); setDateMenu(false);
    if (notes.length === 1 && typeof prepareDragPlan === 'function') {
      try {
        Promise.resolve(prepareDragPlan(note)).then(plan => {
          if (dragSessionRef.current !== session || session.ending || !plan) return;
          session.plan = plan;
          setDragSession(current => current && current.paths === session.paths
            ? { ...current, plan: plan } : current);
        }).catch(() => {});
      } catch {
        // Hint falls back to the generic auto wording; the drop still resolves the format itself.
      }
    }
  }

  /** 立即清掉拖放目标（离开标签栏空白处时用，不走 150ms 防抖）。 */
  function clearDropTarget() {
    const session = dragSessionRef.current;
    if (!session || session.ending) return;
    clearTimeout(leaveTimer.current);
    setDropTarget(null);
  }

  function hoverDragAction(kind, targetId = null, meta = null) {
    if (!dragSessionRef.current || dragSessionRef.current.ending) return;
    clearTimeout(leaveTimer.current);
    // Chromium may report a null relatedTarget between the button and its floating rows.
    if (!kind) {
      const session = dragSessionRef.current;
      leaveTimer.current = setTimeout(() => {
        if (dragSessionRef.current === session && !session.ending) setDropTarget(null);
      }, 150);
      return;
    }
    setDropTarget((current) => {
      const id = targetId || null;
      const extra = kind === 'host' && meta && typeof meta === 'object'
        ? { hostKind: meta.hostKind || 'workspace', sessionId: meta.sessionId || null } : null;
      if (current?.kind === kind && current.id === id
        && (!extra || (current.hostKind === extra.hostKind && current.sessionId === extra.sessionId))) return current;
      return extra ? { kind, id, ...extra } : { kind, id };
    });
  }

  function deleteDrop(event) {
    const session = dragSessionRef.current;
    if (!session || session.ending) return;
    const note = session.note;
    const path = event.dataTransfer.getData(NOTE_DRAG_TYPE);
    if (path !== note.path) { endCardDrag(); return; }
    endCardDrag('drop', session.notes.length > 1 ? onBatchDrop('delete', session.notes) : runDelete(note));
  }

  function archiveDrop(event) {
    const session = dragSessionRef.current;
    if (!session || session.ending) return;
    const note = session.note;
    const path = event.dataTransfer.getData(NOTE_DRAG_TYPE);
    if (path !== note.path) { endCardDrag(); return; }
    endCardDrag('drop', session.notes.length > 1 ? onBatchDrop('archive', session.notes) : runArchive(note));
  }

  /** 把便签拖到工作空间标签上，松手即移动到该文件夹。 */
  function workspaceDrop(event, workspace) {
    const session = dragSessionRef.current;
    if (!session || session.ending || !workspace) return;
    const note = session.note;
    const path = event.dataTransfer.getData(NOTE_DRAG_TYPE);
    if (path !== note.path) { endCardDrag(); return; }
    endCardDrag('drop', session.notes.length > 1 ? onBatchDrop('move', session.notes, workspace) : moveWorkspaceNote(note, workspace));
  }

  /** 拖到发送位后结束拖拽，再打开共享工作区/形式菜单。 */
  function deepSeekDrop(event) {
    const session = dragSessionRef.current;
    if (!session || session.ending) return;
    const note = session.note;
    const path = event.dataTransfer.getData(NOTE_DRAG_TYPE);
    if (path !== note.path) { endCardDrag(); return; }
    if (session.notes.length !== 1) { endCardDrag(); return; }
    const modifiers = finalModifiers(event, session);
    endCardDrag('drop');
    requestDeepSeek(note, event.currentTarget, modifiers, { attachmentOnly: true });
  }


  return { dragSession, dragSessionRef, dragMotionRef, dragNote, dropAction, dropTargetId, dropTarget, endCardDrag, startCardDrag, hoverDragAction, clearDropTarget, deleteDrop, archiveDrop, deepSeekDrop, workspaceDrop };
}

export { useCardDrag };
