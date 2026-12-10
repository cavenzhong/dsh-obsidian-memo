import { panelIsVisible } from '../data/visibility.js';
import { React } from '../react.js';
import { isAbortError } from '../utils.js';

export function useFileHistory({ aliveRef, request, refreshNow, noteDrawerRef, closeNoteDrawer, loadNote, pushToast, pushErrorToast, tRef, panelRef, enabled }) {
  const stepRef = React.useRef(null);
  stepRef.current = async (redo) => {
    try {
      const result = await request('fileHistory', { redo });
      if (!aliveRef.current || !result?.label) return;
      pushToast({ kind: 'success', text: tRef.current(redo ? 'history.redone' : 'history.undone', { action: tRef.current(`history.${result.label}`) }) });
      const path = noteDrawerRef.current?.path;
      const view = await refreshNow(false);
      if (path && noteDrawerRef.current?.path === path && result.paths?.includes(path)) {
        if (view?.notes && !view.notes.some(note => note.path === path)) closeNoteDrawer();
        else await loadNote(path);
      }
    } catch (error) {
      if (aliveRef.current && !isAbortError(error)) { pushErrorToast(error); refreshNow(false); }
    }
  };

  React.useEffect(() => {
    const panel = panelRef.current;
    const doc = panel?.ownerDocument;
    if (!enabled || !doc) return undefined;
    const listener = event => {
      if (event.key?.toLowerCase() !== 'z' || !event.metaKey || event.ctrlKey || event.altKey ||
          event.defaultPrevented || event.isComposing || event.keyCode === 229 || !panelIsVisible(panel)) return;
      const target = event.target;
      if (target !== doc.body && !panel.contains(target)) return;
      if (target?.isContentEditable || target?.closest?.('input,textarea,select,[role="textbox"],.cm-editor,[contenteditable]:not([contenteditable="false"])')) return;
      event.preventDefault(); event.stopPropagation();
      if (!event.repeat) stepRef.current(event.shiftKey === true);
    };
    doc.addEventListener('keydown', listener, true);
    return () => doc.removeEventListener('keydown', listener, true);
  }, [enabled, panelRef]);
}
