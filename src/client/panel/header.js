/** 顶栏的纯渲染函数：标题/版本/计数与操作一行，工作空间标签栏在下方。 */
import { CalendarIcon, FolderTreeIcon, GearIcon, SortIcon } from '../components/icons.js';
import { DATE_FILTERS, SORT_OPTIONS } from '../constants.js';
import { h } from '../react.js';
import { formatVersionLabel } from '../utils.js';
import { SearchToggle } from '../wall/search-bar.js';
import { dateFilterOption } from '../wall/model.js';

function renderPanelHeader({
  chooseDateFilter, chooseSort, dateEnabled, dateFilter, dateMenu, dateRealtime,
  dateWrapRef, model, searchControls, zen, includeSubfolders, openDateMenu, openSettings, openSortMenu,
  scheduleDateMenuClose, scheduleSortMenuClose, setDateMenu, setSortMenu,
  settingsOpen, sortId, sortMenu, sortWrapRef, subfoldersBusy, t, toggleDateEnabled, toggleDateRealtime,
  toggleSubfolders, view, workspaceBar, onHeaderPointerDown, onHeaderPointerMove,
  onHeaderPointerUp, onHeaderPointerCancel, onHeaderClick,
}) {
    function focusFirstSortOption() {
      requestAnimationFrame(() => sortWrapRef.current?.querySelector('[role="menuitemradio"]')?.focus());
    }
    const dateRangeLabel = t(dateFilterOption(dateFilter).labelKey);
    const count = model.sortedNotes.length;
    const searchActionLabel = t(model.searchError ? 'panel.retry' : 'search.clear');
    const searchCount = model.query && t(model.searchError ? 'search.countError' : model.searching ? 'search.countLoading' : 'search.count', { count, total: model.scopeCount });
    return h('header', {
      className: 'SN_head',
      onPointerDown: onHeaderPointerDown,
      onPointerMove: onHeaderPointerMove,
      onPointerUp: onHeaderPointerUp,
      onPointerCancel: onHeaderPointerCancel,
      onLostPointerCapture: onHeaderPointerCancel,
      onClick: onHeaderClick,
    },
      h('div', { className: 'SN_headTop' },
        h('div', { className: 'SN_headMain' },
          h('div', { className: 'SN_titleRow' },
            h('div', { className: 'SN_titleIdentity' },
              h('h1', { className: 'SN_title' }, t('panel.title')),
              // 版本与标题一起布局，窄栏允许较长的搜索计数另起一行。
              h('span', { className: 'SN_headByline' }, formatVersionLabel(view.version) ? 'v' + formatVersionLabel(view.version) : ''),
            ),
            view.loaded ? (model.query
              ? h('button', { type: 'button', className: 'SN_count SN_searchCount', title: searchActionLabel,
                'aria-label': searchCount + ' · ' + searchActionLabel,
                onClick: model.searchError ? model.retrySearch : () => searchControls.changeSearch(model.entry.id, '', true),
              }, h('span', { 'aria-live': 'polite' }, searchCount))
              : h('span', { className: 'SN_count' }, t('panel.count', { count }))) : null,
          ),
        ),
        h('div', { className: 'SN_headActions' },
        // 0.14 日期筛选（顶栏第一个）：点击切换，悬停或方向键打开档位菜单。
        h('div', { className: 'SN_sortWrap SN_dateGroup', ref: dateWrapRef,
          onMouseEnter: openDateMenu,
          onMouseLeave: scheduleDateMenuClose,
          onBlur: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDateMenu(false); },
        },
          h('button', {
            type: 'button',
            className: 'SN_iconBtn',
            'data-active': dateEnabled ? 'true' : 'false',
            'aria-pressed': dateEnabled ? 'true' : 'false',
            'aria-label': dateEnabled
              ? t('date.toggleOn', { range: dateRangeLabel })
              : t('date.toggleOff', { range: dateRangeLabel }),
            title: dateEnabled
              ? t('date.toggleOn', { range: dateRangeLabel })
              : t('date.toggleOff', { range: dateRangeLabel }),
            'aria-haspopup': 'menu',
            'aria-expanded': dateMenu ? 'true' : 'false',
            onKeyDown: (event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault(); openDateMenu();
                requestAnimationFrame(() => dateWrapRef.current?.querySelector('[role="menuitemradio"]')?.focus());
              }
            },
            onContextMenu: (event) => { event.preventDefault(); openDateMenu(); },
            onClick: toggleDateEnabled,
          }, h(CalendarIcon, null)),
          dateMenu ? h('div', { className: 'SN_headerMenuBridge', 'data-no-window-drag': '' }, h('div', {
            className: 'SN_sortMenu',
            role: 'menu',
            'aria-label': t('date.label'),
          },
            DATE_FILTERS.map((option) => {
              // 开关熄灭时菜单里不显示勾选（选任意档位会自动点亮）。
              const current = dateEnabled && option.id === dateFilter;
              return h('button', {
                key: option.id,
                type: 'button',
                className: 'SN_sortItem',
                role: 'menuitemradio',
                'aria-checked': current ? 'true' : 'false',
                'data-active': current ? 'true' : 'false',
                onClick: () => chooseDateFilter(option.id),
              },
                h('span', { className: 'SN_sortCheck', 'aria-hidden': 'true' }, current ? '✓' : ''),
                h('span', null, t(option.labelKey)),
              );
            }),
            h('div', { className: 'SN_menuDivider', 'aria-hidden': 'true' }),
            h('button', {
              type: 'button',
              className: 'SN_dateItem',
              role: 'menuitemcheckbox',
              'aria-checked': dateRealtime ? 'true' : 'false',
              onClick: toggleDateRealtime,
            },
              h('span', {
                className: 'SN_checkBox',
                'data-checked': dateRealtime ? 'true' : 'false',
                'aria-hidden': 'true',
              }, dateRealtime ? '✓' : ''),
              h('span', { className: 'SN_dateItemMain' },
                h('span', { className: 'SN_dateItemLabel' }, t('date.realtime')),
                h('span', { className: 'SN_dateItemHint' }, t('date.realtimeHint')),
              ),
            ),
          )) : null,
        ),
        // 子文件夹开关：跟随当前工作空间。
        h('button', {
          type: 'button',
          className: 'SN_iconBtn',
          'data-active': includeSubfolders ? 'true' : 'false',
          'aria-pressed': includeSubfolders ? 'true' : 'false',
          'aria-label': includeSubfolders ? t('panel.subfolders') : t('panel.topOnly'),
          title: includeSubfolders ? t('panel.subfolders') : t('panel.topOnly'),
          disabled: !view.loaded || subfoldersBusy,
          onClick: toggleSubfolders,
        }, h(FolderTreeIcon, null)),
        h('div', { className: 'SN_sortWrap SN_sortGroup', ref: sortWrapRef,
          onPointerEnter: (event) => { if (event.pointerType === 'mouse') openSortMenu(); },
          onPointerLeave: (event) => { if (event.pointerType === 'mouse') scheduleSortMenuClose(); },
          onBlur: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSortMenu(false); },
        },
          h('button', {
            type: 'button',
            className: 'SN_iconBtn',
            'data-active': sortMenu ? 'true' : 'false',
            'aria-haspopup': 'menu',
            'aria-expanded': sortMenu ? 'true' : 'false',
            'aria-label': t('sort.label'),
            title: t('sort.label'),
            onClick: (event) => {
              openSortMenu();
              if (event.detail === 0) focusFirstSortOption();
            },
            onKeyDown: (event) => {
              if (event.key !== 'ArrowDown') return;
              event.preventDefault();
              openSortMenu();
              focusFirstSortOption();
            },
          }, h(SortIcon, null)),
          sortMenu ? h('div', { className: 'SN_headerMenuBridge', 'data-no-window-drag': '' }, h('div', {
            className: 'SN_sortMenu',
            role: 'menu',
            'aria-label': t('sort.label'),
          },
            SORT_OPTIONS.map((option) => h('button', {
              key: option.id,
              type: 'button',
              className: 'SN_sortItem',
              role: 'menuitemradio',
              'aria-checked': option.id === sortId ? 'true' : 'false',
              'data-active': option.id === sortId ? 'true' : 'false',
              onClick: (event) => {
                if (event.detail === 0) sortWrapRef.current?.querySelector('button')?.focus();
                chooseSort(option.id);
              },
            },
              h('span', { className: 'SN_sortCheck', 'aria-hidden': 'true' }, option.id === sortId ? '✓' : ''),
              h('span', null, t(option.labelKey)),
            )),
          )) : null,
        ),
        !zen ? h(SearchToggle, { t, open: model.controls?.searchOpen, onToggle: searchControls?.toggleSearch, disabled: !view.configured }) : null,
        h('button', {
          type: 'button',
          className: 'SN_iconBtn',
          'data-active': settingsOpen ? 'true' : 'false',
          onClick: openSettings,
          'aria-label': t('panel.settings'),
          title: t('panel.settings'),
        }, h(GearIcon, null)),
        ),
      ),
      workspaceBar,
    );
  }

export { renderPanelHeader };
