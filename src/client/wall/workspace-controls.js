/** Workspace-specific controls; old global preferences are still read as migration defaults. */
import { SORT_OPTIONS } from '../constants.js';
import { readStoredDateEnabled, readStoredDateFilter, readStoredDateRealtime, readStoredSort } from '../preferences.js';
import { SEARCH_QUERY_LIMIT } from '../../shared/note-search.js';
import { isDateFilterId } from './model.js';

const CONTROLS_KEY = 'dsh-sticky-notes.wall-controls.v1';

function readDefaultControls() {
  return {
    sortId: readStoredSort(), dateFilter: readStoredDateFilter(), dateEnabled: readStoredDateEnabled(),
    dateRealtime: readStoredDateRealtime(), includeSubfolders: true, displayEnabled: true, showArchived: false, searchOpen: false, searchText: '',
  };
}

function readWorkspaceControls(scope, defaults) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CONTROLS_KEY + ':' + scope));
    if (!saved || typeof saved !== 'object') return defaults;
    return {
      sortId: SORT_OPTIONS.some(({ id }) => id === saved.sortId) ? saved.sortId : defaults.sortId,
      dateFilter: isDateFilterId(saved.dateFilter) ? saved.dateFilter : defaults.dateFilter,
      dateEnabled: typeof saved.dateEnabled === 'boolean' ? saved.dateEnabled : defaults.dateEnabled,
      dateRealtime: typeof saved.dateRealtime === 'boolean' ? saved.dateRealtime : defaults.dateRealtime,
      includeSubfolders: saved.includeSubfolders !== false,
      displayEnabled: saved.displayEnabled !== false,
      showArchived: saved.showArchived === true,
      searchOpen: saved.searchOpen === true,
      searchText: typeof saved.searchText === 'string' ? saved.searchText.slice(0, SEARCH_QUERY_LIMIT) : '',
    };
  } catch {
    return defaults;
  }
}

function storeWorkspaceControls(scope, controls) {
  try { window.localStorage.setItem(CONTROLS_KEY + ':' + scope, JSON.stringify(controls)); }
  catch { /* Disabled storage does not affect the current panel. */ }
}

export { readDefaultControls, readWorkspaceControls, storeWorkspaceControls };
