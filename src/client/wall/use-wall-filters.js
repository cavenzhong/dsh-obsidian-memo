/** Manages remembered workspace controls and the active workspace's top-bar popovers. */
import { SORT_OPTIONS } from '../constants.js';
import { React } from '../react.js';
import { SEARCH_QUERY_LIMIT } from '../../shared/note-search.js';
import { isDateFilterId } from './model.js';
import { readDefaultControls, readWorkspaceControls, storeWorkspaceControls } from './workspace-controls.js';

const MENU_CLOSE_MS = 350;

function useWallFilters({ vaultPath, activeId, paneEntries }) {
  const [defaults] = React.useState(readDefaultControls);
  const record = React.useMemo(() => new Map(), [vaultPath]);
  const [overrides, setOverrides] = React.useState(() => new Map());
  const scopeOf = (id) => JSON.stringify([vaultPath, id]);
  const scope = scopeOf(activeId);
  function getControls(id) {
    const key = scopeOf(id);
    if (!record.has(key)) record.set(key, vaultPath ? readWorkspaceControls(key, defaults) : defaults);
    return overrides.get(key) || record.get(key);
  }
  const controls = getControls(activeId);
  const paneControls = paneEntries.map(({ id }) => getControls(id));
  function update(id, patch) {
    const key = scopeOf(id);
    const next = { ...getControls(id), ...patch };
    setOverrides((current) => new Map(current).set(key, next));
    if (vaultPath) storeWorkspaceControls(key, next);
  }

  const [popover, setPopover] = React.useState(null);
  const sortMenu = popover?.scope === scope && popover.kind === 'sort';
  const dateMenu = popover?.scope === scope && popover.kind === 'date';
  const displayMenu = popover?.scope === scope && popover.kind === 'display';
  const displayWrapRef = React.useRef(null);
  const displayCloseTimer = React.useRef(null);
  const sortWrapRef = React.useRef(null);
  const dateWrapRef = React.useRef(null);
  const sortCloseTimer = React.useRef(null);
  const dateCloseTimer = React.useRef(null);
  const searchFocusRef = React.useRef(null);
  const [nowTick, setNowTick] = React.useState(() => Date.now());

  React.useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  React.useEffect(() => {
    setPopover((value) => value?.scope === scope ? value : null);
    return () => {
      clearTimeout(sortCloseTimer.current);
      clearTimeout(dateCloseTimer.current);
      clearTimeout(displayCloseTimer.current);
    };
  }, [scope]);

  React.useEffect(() => {
    if ((!sortMenu && !dateMenu && !displayMenu) || typeof document === 'undefined') return undefined;
    const wrap = sortMenu ? sortWrapRef : dateMenu ? dateWrapRef : displayWrapRef;
    const onPointerDown = (event) => {
      if (!wrap.current?.contains(event.target)) { setDateMenu(false); setSortMenu(false); setDisplayMenu(false); }
    };
    document.addEventListener('mousedown', onPointerDown, true);
    return () => document.removeEventListener('mousedown', onPointerDown, true);
  }, [scope, sortMenu, dateMenu, displayMenu]);

  function setSortMenu(open) {
    clearTimeout(sortCloseTimer.current);
    sortCloseTimer.current = null;
    if (open) setPopover({ scope, kind: 'sort' });
    else setPopover((value) => value?.kind === 'sort' ? null : value);
  }

  function setDisplayMenu(open) {
    clearTimeout(displayCloseTimer.current);
    if (open) setPopover({ scope, kind: 'display' });
    else setPopover((value) => value?.kind === 'display' ? null : value);
  }

  function setDateMenu(open, id = activeId) {
    clearTimeout(dateCloseTimer.current);
    dateCloseTimer.current = null;
    if (open) setPopover({ scope: scopeOf(id), kind: 'date' });
    else setPopover((value) => value?.kind === 'date' ? null : value);
  }

  function scheduleMenuClose(wrapRef, timer, close) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      const menu = wrapRef.current?.querySelector('[role="menu"]');
      if (!menu?.contains(menu.ownerDocument.activeElement)) close(false);
    }, MENU_CLOSE_MS);
  }

  function openSearch() {
    setSortMenu(false);
    setDateMenu(false);
    setDisplayMenu(false);
    searchFocusRef.current = scope;
    update(activeId, { searchOpen: true });
  }

  function toggleSearch() {
    if (!controls.searchOpen) { openSearch(); return; }
    searchFocusRef.current = null;
    update(activeId, { searchOpen: false });
  }

  return {
    ...controls, paneControls, sortMenu, dateMenu, sortWrapRef, dateWrapRef, nowTick, setNowTick, setSortMenu, setDateMenu,
    displayMenu, displayWrapRef, setDisplayMenu,
    scheduleDisplayMenuClose: () => scheduleMenuClose(displayWrapRef, displayCloseTimer, setDisplayMenu),
    toggleDisplayEnabled() { update(activeId, { displayEnabled: !controls.displayEnabled }); setDisplayMenu(false); },
    enableDisplay: (id) => update(id, { displayEnabled: true, includeSubfolders: true }),
    toggleShowArchived: () => update(activeId, { showArchived: !controls.showArchived }),
    openSortMenu: () => setSortMenu(true),
    scheduleSortMenuClose: () => scheduleMenuClose(sortWrapRef, sortCloseTimer, setSortMenu),
    chooseSort(id) {
      if (!SORT_OPTIONS.some((option) => option.id === id)) return;
      update(activeId, { sortId: id });
      setSortMenu(false);
    },
    openDateMenu: () => setDateMenu(true),
    scheduleDateMenuClose: () => scheduleMenuClose(dateWrapRef, dateCloseTimer, setDateMenu),
    toggleDateEnabled() { update(activeId, { dateEnabled: !controls.dateEnabled }); setDateMenu(false); },
    chooseDateFilter(id) {
      if (!isDateFilterId(id)) return;
      update(activeId, { dateFilter: id, dateEnabled: true });
      setDateMenu(false);
    },
    toggleDateRealtime: () => update(activeId, { dateRealtime: !controls.dateRealtime }),
    openSearch, toggleSearch,
    closeEmptySearch(id) {
      if (searchFocusRef.current === scopeOf(id)) searchFocusRef.current = null;
      update(id, { searchOpen: false, searchText: '' });
    },
    toggleWorkspaceSubfolders: (id) => update(id, { includeSubfolders: !getControls(id).includeSubfolders }),
    changeSearch(id, value, focus = false) {
      if (focus) searchFocusRef.current = scopeOf(id);
      update(id, { searchText: value.slice(0, SEARCH_QUERY_LIMIT) });
    },
    focusSearch(id, input) {
      if (!input || searchFocusRef.current !== scopeOf(id)) return;
      searchFocusRef.current = null;
      input.focus({ preventScroll: true });
    },
  };
}

export { useWallFilters };
