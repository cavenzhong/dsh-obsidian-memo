/** 复制、系统打开、归档、删除与撤回；维护乐观视图和操作错误。 */
import { UNDO_MS } from '../constants.js';
import { React } from '../react.js';
import { findTitleLine } from '../reader/title-line.js';
import { isAbortError } from '../utils.js';

function markdownForClipboard(note, titleMode) {
  const lines = note.body.split('\n');
  const { index } = findTitleLine(lines, titleMode);
  const title = index < 0 ? note.title : lines.splice(index, 1)[0];
  const bodyStart = lines.findIndex((line) => line.trim() !== '');
  if (bodyStart < 0) return title;
  return `${title}\n\n${lines.slice(bodyStart).join('\n')}`;
}

function useNoteActions({
  aliveRef, closeNoteDrawer, localPending, noteDrawerRef, pushErrorToast, pushToast,
  refreshNow, request, setHoverPath, titleMode, tRef, updateView, viewRef,
}) {
  const deletingRef = React.useRef(new Set());

  function undoArchive(undoToken) {
    request('undoArchive', { undoToken: undoToken })
      .then(() => {
        if (!aliveRef.current) return;
        pushToast({ text: tRef.current('toast.restored'), kind: 'success' });
        return refreshNow(false);
      })
      .catch((error) => {
        if (aliveRef.current && !isAbortError(error)) pushErrorToast(error);
      });
  }

  async function undoDelete(undoToken) {
    try {
      await request('undoDelete', { undoToken });
      if (!aliveRef.current) return;
      pushToast({ text: tRef.current('toast.restored'), kind: 'success' });
      await refreshNow(false);
    } catch (error) { if (aliveRef.current && !isAbortError(error)) pushErrorToast(error); }
  }

  async function runDelete(note) {
    if (!note || deletingRef.current.has(note.path) || note.pending || localPending[note.path]) return;
    deletingRef.current.add(note.path);
    try {
      const result = await request('deleteNote', { path: note.path });
      if (!aliveRef.current) return;
      const previous = viewRef.current;
      updateView(Object.assign({}, previous, { notes: previous.notes.filter((item) => item.path !== note.path) }));
      if (noteDrawerRef.current?.path === note.path) closeNoteDrawer();
      setHoverPath(null);
      pushToast({ text: tRef.current('toast.deleted'), kind: 'success',
        timeout: UNDO_MS,
        action: { label: tRef.current('toast.deleteUndo'), run: () => undoDelete(result.undoToken) } });
      if (result.sharedImageCount) pushToast({ text: tRef.current('toast.sharedImages') });
      refreshNow(false);
    } catch (error) {
      if (aliveRef.current && !isAbortError(error)) { pushErrorToast(error); refreshNow(false); }
    }
    finally { deletingRef.current.delete(note.path); }
  }

  async function copyNote(note) {
    if (!note) return;
    try {
      const clipboard = navigator.clipboard;
      if (!clipboard) throw new Error('Clipboard API unavailable');
      const text = request('note', { path: note.path }).then((full) => markdownForClipboard(full, titleMode));
      if (typeof ClipboardItem === 'function' && typeof clipboard.write === 'function') {
        // Begin the write in the click handler while the note reads are still pending.
        const blob = text.then((value) => new Blob([value], { type: 'text/plain' }));
        const write = async () => clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
        await Promise.all([blob, write()]);
      } else {
        await clipboard.writeText(await text);
      }
      if (aliveRef.current) pushToast({ text: tRef.current('toast.copied'), kind: 'success' });
    } catch (error) {
      if (aliveRef.current && !isAbortError(error)) pushErrorToast(new Error(tRef.current('toast.copyFailed')));
    }
  }

  function runArchive(note) {
    if (!note) return;
    const archived = note.archived !== true;
    const payload = archived ? { path: note.path } : { path: note.path, archived: false };
    if (tRef.current('ui.locale') === 'en') payload.language = 'en';
    return request('archive', payload)
      .then((value) => {
        if (!aliveRef.current) return;
        const previous = viewRef.current;
        updateView(Object.assign({}, previous, {
          notes: previous.notes.map((item) => item.path === note.path ? { ...item, archived } : item),
        }));
        if (noteDrawerRef.current && noteDrawerRef.current.path === note.path) closeNoteDrawer();
        const token = value && typeof value.undoToken === 'string' ? value.undoToken : '';
        if (token !== '') {
          pushToast({
            text: tRef.current(archived ? 'toast.archived' : 'toast.restored'),
            kind: 'success',
            timeout: UNDO_MS,
            action: { label: tRef.current('toast.undo'), run: () => undoArchive(token) },
          });
        } else {
          pushToast({ text: tRef.current(archived ? 'toast.archived' : 'toast.restored'), kind: 'success' });
        }
        refreshNow(false);
      })
      .catch((error) => {
        if (aliveRef.current && !isAbortError(error)) pushErrorToast(error);
      });
  }

  async function runBatch(action, items) {
    try {
      const { results } = await request('batchNotes', { action, items });
      if (!aliveRef.current) return;
      const successful = results.filter(item => item.ok);
      const failed = results.filter(item => !item.ok);
      if (successful.length) {
        const token = successful.find(item => item.value?.undoToken)?.value.undoToken;
        const byPath = new Map(successful.map(item => [item.path, item.value]));
        const previous = viewRef.current;
        updateView({ ...previous, notes: previous.notes.flatMap(note => {
          const value = byPath.get(note.path);
          if (!value) return [note];
          return action === 'delete' ? [] : action === 'move' ? (value.note ? [value.note] : []) : [{ ...note, archived: value.archived }];
        }) });
        if (byPath.has(noteDrawerRef.current?.path)) closeNoteDrawer();
        pushToast({ kind: 'success', text: tRef.current('history.batch', { count: successful.length, action: tRef.current(`history.${action}`) }),
          timeout: UNDO_MS, action: token ? { label: tRef.current('toast.undo'), run: () => undoFileAction(token) } : null });
      }
      if (failed.length) pushErrorToast(new Error(tRef.current('history.batchFailed', { count: failed.length, message: failed[0].error })));
      await refreshNow(false);
    } catch (error) {
      if (aliveRef.current && !isAbortError(error)) { pushErrorToast(error); refreshNow(false); }
    }
  }

  async function undoFileAction(undoToken) {
    try {
      await request('fileHistory', { undoToken });
      if (aliveRef.current) { pushToast({ text: tRef.current('toast.restored'), kind: 'success' }); await refreshNow(false); }
    } catch (error) { if (aliveRef.current && !isAbortError(error)) pushErrorToast(error); }
  }

  function openInObsidian(note) {
    if (!note || typeof note.path !== 'string' || note.path === '') return;
    request('openInObsidian', { path: note.path })
      .catch((error) => {
        if (aliveRef.current && !isAbortError(error)) pushErrorToast(error);
      });
  }

  return { runDelete, copyNote, runArchive, openInObsidian, runBatch };
}

export { useNoteActions };
