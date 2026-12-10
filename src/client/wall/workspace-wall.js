/** 每个空间独立持有滚动元素和分页；工作空间的搜索栏和便签墙。 */
import { WORKSPACE_ALL_ID } from '../constants.js';
import { React, h } from '../react.js';
import { dateFilterOption } from './model.js';
import { renderWorkspaceSearch } from './search-bar.js';
import { useWallContent } from './use-wall-content.js';
import { useWallPaging } from './use-wall-paging.js';

function WorkspaceWall({ model, active, split, onSelect, onBackTopChange, searchControls, ...props }) {
  const { entry, controls, query, sortedNotes, workspaceEmpty, workspaceNeedsSubfolders } = model;
  const wallRef = React.useRef(null);
  const paging = useWallPaging({ ...props, ...controls, query, wallRef, sortedNotes });
  React.useEffect(() => {
    if (!sortedNotes.length) onBackTopChange(entry.id, false);
    return () => onBackTopChange(entry.id, false);
  }, [Boolean(sortedNotes.length), entry.id, onBackTopChange]);
  const { renderContent } = useWallContent({
    ...props, ...paging, wallRef, sortedNotes, workspaceEmpty, workspaceNeedsSubfolders,
    search: model, clearSearch: () => searchControls.changeSearch(entry.id, '', true),
    dateRangeLabel: props.t(dateFilterOption(controls.dateFilter).labelKey),
    openDateMenu: () => { onSelect(entry.id); props.setDateMenu(true, entry.id); },
    workspaceActive: entry.path !== '.' || split, workspaceLabel: entry.label, workspacePrimary: entry.primary === true,
    onExitWorkspace: () => onSelect(WORKSPACE_ALL_ID),
    onShowSubfolders: () => props.onShowSubfolders(entry, controls),
    setShowBackTop: (show) => onBackTopChange(entry.id, show),
  });
  return h('section', {
    className: 'SN_workspacePane', 'data-wall-workspace': entry.id, 'data-current': active ? 'true' : 'false',
    'aria-label': entry.label,
    onPointerDownCapture: split ? (event) => { if (event.button === 0) onSelect(entry.id); } : undefined,
    onFocusCapture: split ? () => onSelect(entry.id) : undefined,
  },
    split ? h('div', { className: 'SN_workspacePaneLabel', title: entry.label }, entry.label) : null,
    h('div', { className: 'SN_workspaceContent' },
      controls.searchOpen ? h('div', { className: 'SN_wallSearchDock' },
        renderWorkspaceSearch(model, { ...searchControls, t: props.t }),
      ) : null,
      renderContent(),
    ),
  );
}

export { WorkspaceWall };
