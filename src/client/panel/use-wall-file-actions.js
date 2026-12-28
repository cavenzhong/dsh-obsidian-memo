/** Compose the wall's file actions, drag session and cross-pane selection. */
import { useCardDrag } from '../drag/use-card-drag.js';
import { mergeNotes } from '../capture/merge.js';
import { useNoteActions } from '../wall/use-note-actions.js';
import { useNoteSelection } from '../wall/use-note-selection.js';

export function useWallFileActions(options) {
  const { currentSettings, workspaces, panelRef, locked, wallModels, deepseek, pushErrorToast, tRef, localPending, editingRef, noteDrawerRef } = options;
  const scope = JSON.stringify([currentSettings.vaultPath, workspaces.zen, wallModels.map(({ entry, query, includeSubfolders, controls }) => [
    entry.id, query, includeSubfolders, controls?.displayEnabled !== false && controls?.showArchived === true,
    controls?.dateEnabled && controls.dateFilter, controls?.dateEnabled && controls.dateRealtime, controls?.sortId,
  ]).sort(([a], [b]) => a.localeCompare(b))]);
  const picked = useNoteSelection({ panelRef, scope, disabled: locked });
  const notes = [...new Map(wallModels.flatMap(model => model.sortedNotes).map(item => [item.path, item])).values()];
  const selected = picked.paths.size < 2 ? [] : notes.filter(note => picked.paths.has(note.path) && !note.pending && !localPending[note.path]);
  async function mergePicked(title) {
    if (editingRef.current && selected.some(note => note.path === noteDrawerRef.current?.path)) {
      throw new Error(tRef.current('workspace.busyEditing'));
    }
    const result = await mergeNotes({ notes: selected, title, targetDir: workspaces.captureTarget, request: options.request, t: tRef.current });
    picked.clearIfCurrent(picked.paths);
    return result;
  }
  const actions = useNoteActions(options);
  function targets(note) { return picked.targets(note, notes.filter(item => !localPending[item.path])); }
  function runBatch(action, items, workspace) {
    if (items.some(item => editingRef.current && item.path === noteDrawerRef.current?.path)) {
      pushErrorToast(new Error(tRef.current('workspace.busyEditing')));
      return;
    }
    picked.clear();
    const archive = !items.every(item => item.archived);
    return actions.runBatch(action, items.map(item => ({ path: item.path,
      ...(action === 'move' ? { targetDir: workspaces.targetFor(workspace) } : {}),
      ...(action === 'archive' ? { archived: archive, language: tRef.current('ui.locale') } : {}),
    })));
  }
  const drag = useCardDrag({ ...options, requestDeepSeek: deepseek.requestSend, onHostDrop: deepseek.sendToHostTarget,
    prepareDragPlan: deepseek.prepareDragPlan,
    runArchive: actions.runArchive, runDelete: actions.runDelete, moveWorkspaceNote: workspaces.move,
    selectTargets: targets, onBatchDrop: runBatch,
  });
  function withSelection(action, single) {
    return (note) => {
      if (!note) return;
      const items = targets(note);
      if (items.length > 1) return runBatch(action, items);
      return single(note);
    };
  }
  function deletePicked() {
    if (locked) return;
    const note = notes.find(item => picked.paths.has(item.path) && !item.pending && !localPending[item.path]);
    if (note) return withSelection('delete', actions.runDelete)(note);
  }
  return { ...actions, ...drag, picked, deletePicked, mergePicked, mergeCount: selected.length,
    runDelete: withSelection('delete', actions.runDelete) };
}
