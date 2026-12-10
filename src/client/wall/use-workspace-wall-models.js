/** Date, sorting and full-text search are derived separately for each visible workspace. */
import { filterNotesByWorkspace } from '../panel/workspaces.js';
import { React } from '../react.js';
import { filterNotesByDate, sortNotes } from './model.js';
import { useNoteSearch } from './use-note-search.js';

const EMPTY = [];

function useWorkspaceWallModel(entry, controls, view, nowTick) {
  const { vaultPath, includeSubfolders } = view.settings || {};
  const displayEnabled = controls?.displayEnabled !== false;
  const topOnly = !displayEnabled || (entry?.primary ? includeSubfolders : controls?.includeSubfolders) === false;
  const showArchived = displayEnabled && controls?.showArchived === true;
  const notes = React.useMemo(() => entry ? filterNotesByWorkspace(showArchived ? view.notes : view.notes.filter((note) => !note.archived), entry.path, vaultPath, { topOnly }) : EMPTY,
    [entry?.id, entry?.path, view.notes, vaultPath, topOnly, showArchived]);
  const { dateFilter, dateRealtime, dateEnabled, sortId, searchOpen, searchText } = controls || {};
  const clock = dateEnabled && dateRealtime ? nowTick : undefined;
  const inDateScope = React.useMemo(() => filterNotesByDate(notes, dateFilter, dateRealtime, clock, undefined, dateEnabled),
    [notes, dateFilter, dateRealtime, clock, dateEnabled]);
  const search = useNoteSearch(inDateScope, entry && searchOpen ? searchText : '', vaultPath);
  const sortedNotes = React.useMemo(() => sortNotes(search.notes, sortId), [search.notes, sortId]);
  return React.useMemo(() => entry ? ({
    entry, controls, includeSubfolders: !topOnly, sortedNotes, scopeCount: inDateScope.length,
    workspaceEmpty: !notes.length, workspaceNeedsSubfolders: topOnly && entry.path !== '.',
    query: search.query, searching: search.pending, searchError: search.error, retrySearch: search.retry,
  }) : null, [entry, controls, sortedNotes, inDateScope.length, notes.length, topOnly, search.query, search.pending, search.error, search.retry]);
}

function useWorkspaceWallModels({ paneEntries, paneControls, view, nowTick }) {
  // Both potential slots always run their hooks, even when the second pane is hidden.
  const first = useWorkspaceWallModel(paneEntries[0], paneControls[0], view, nowTick);
  const second = useWorkspaceWallModel(paneEntries[1], paneControls[1], view, nowTick);
  return React.useMemo(() => second ? [first, second] : [first], [first, second]);
}

export { useWorkspaceWallModels };
