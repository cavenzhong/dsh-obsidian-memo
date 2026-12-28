/** One selection across visible panes; a drag freezes a snapshot of this set. */
import { React } from '../react.js';

export const MAX_SELECTED_NOTES = 50;
const empty = new Set();

export function useNoteSelection({ panelRef, scope, disabled }) {
  const [record, setRecord] = React.useState(null);
  const paths = record?.scope === scope ? record.paths : empty;
  // A scope change ends the selection; switching back must not re-arm an old batch.
  React.useEffect(() => {
    setRecord(previous => previous && previous.scope !== scope ? null : previous);
  }, [scope]);
  function select(next) {
    if (disabled) return;
    const paths = new Set([...next].slice(0, MAX_SELECTED_NOTES));
    setRecord(previous => {
      const current = previous?.scope === scope ? previous.paths : empty;
      if (current.size === paths.size && [...paths].every(path => current.has(path))) return previous;
      return paths.size ? { scope, paths } : null;
    });
  }
  function clear() { setRecord(null); }
  function clearIfCurrent(paths) { setRecord(previous => previous?.paths === paths ? null : previous); }
  function toggle(note, event) {
    if (!event.metaKey || disabled || !note.path || note.pending) return;
    setRecord(previous => {
      const next = new Set(previous?.scope === scope ? previous.paths : empty);
      if (next.has(note.path)) next.delete(note.path);
      else if (next.size < MAX_SELECTED_NOTES) next.add(note.path);
      return next.size ? { scope, paths: next } : null;
    });
  }
  React.useEffect(() => {
    if (!paths.size || disabled) return undefined;
    const doc = panelRef.current?.ownerDocument;
    function escape(event) {
      if (event.key !== 'Escape' || event.defaultPrevented || event.target?.closest?.('input,textarea,[contenteditable]')) return;
      const panel = panelRef.current;
      if (event.target !== doc.body && !panel?.contains(event.target)) return;
      event.stopPropagation(); clear();
    }
    doc?.addEventListener('keydown', escape, true);
    return () => doc?.removeEventListener('keydown', escape, true);
  }, [paths, disabled, panelRef]);
  function targets(note, notes) {
    if (!paths.has(note.path)) return [note];
    return [note, ...notes.filter(item => item.path !== note.path && paths.has(item.path) && !item.pending)];
  }
  return { paths, clear, clearIfCurrent, select, toggle, targets };
}
