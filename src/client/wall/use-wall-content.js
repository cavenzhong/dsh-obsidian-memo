/** 便签墙卡片 memo、加载占位和配置/错误/空目录状态。 */
import { formatDiagnostic } from '../i18n/diagnostics.js';
import { CenterState } from '../components/feedback.js';
import { Fragment, React, h } from '../react.js';
import { useWallMarquee } from './use-wall-marquee.js';
import { NoteCard } from './note-card.js';

function useWallContent({
  actionsRef, dateRangeLabel, dragNote, dragPaths, batchPaths, onBatchSelect, onBatchDelete, emojis, handleRefresh, handleWallClick,
  handleWallMouseDown, hoverPath, loadError, loadMoreRef, loadingMore, localPending, noteDrawer,
  openSettings, openDateMenu, clearSearch, search, setShowBackTop, sortedNotes, t, view, visibleLimit, wallRef,
  workspaceActive, workspaceLabel, workspaceEmpty, workspaceNeedsSubfolders, workspacePrimary, onExitWorkspace, onShowSubfolders, workspacePaperForNote,
}) {
  const marquee = useWallMarquee(handleWallMouseDown, handleWallClick, onBatchSelect, batchPaths);
  const cardLocaleRef = React.useRef({ t: t, tick: 0 });

  if (cardLocaleRef.current.t !== t) {
    cardLocaleRef.current = { t: t, tick: cardLocaleRef.current.tick + 1 };
  }

  const wallCards = React.useMemo(() => sortedNotes.slice(0, visibleLimit).map((note) => h(NoteCard, {
    key: cardLocaleRef.current.tick + ':' + note.path,
    note, emojis, paper: workspacePaperForNote(note), pending: note.pending || localPending[note.path] || null,
    hoverActive: Boolean(hoverPath && hoverPath.path === note.path),
    drawerOpen: Boolean(noteDrawer),
    dragging: Boolean(dragPaths?.has(note.path) || dragNote?.path === note.path), batchSelected: batchPaths?.has(note.path), actions: actionsRef,
  })), [sortedNotes, visibleLimit, emojis, localPending, hoverPath, Boolean(noteDrawer), dragNote?.path, dragPaths, batchPaths, cardLocaleRef.current.tick, workspacePaperForNote]);

  function renderWall() {
    // 0.13.8 动态加载：只渲染前 visibleLimit 张（默认 50）；哨兵滚进视口再补下一批。
    const hasMore = sortedNotes.length > visibleLimit;
    return h('div', {
      className: 'SN_wall', ref: wallRef, tabIndex: -1, 'data-marquee': marquee.bounds ? 'true' : undefined,
      onKeyDown: (event) => {
        if (event.target !== event.currentTarget || event.isComposing || event.keyCode === 229 || event.key !== 'Backspace' || (!event.metaKey && !event.ctrlKey) || !batchPaths?.size) return;
        event.preventDefault(); event.stopPropagation(); if (!event.repeat) onBatchDelete();
      },
      onScroll: (event) => {
        const wall = event.currentTarget;
        setShowBackTop(wall.scrollTop >= wall.clientHeight && wall.scrollTop > 0);
      },
      ...marquee.handlers,
    },
      wallCards,
      marquee.bounds && h('div', { className: 'SN_wallMarquee', style: marquee.bounds, 'aria-hidden': 'true' }),
      h('div', {
        key: 'load-more',
        className: 'SN_loadMore',
        'data-loading': loadingMore ? 'true' : 'false',
        ref: loadMoreRef,
        role: 'status',
        'aria-live': 'polite',
        'aria-hidden': hasMore || loadingMore ? undefined : 'true',
        'aria-label': loadingMore ? t('panel.loadingMore') : undefined,
      },
        loadingMore
          ? h(Fragment, null,
            h('span', { className: 'SN_loadDots', 'aria-hidden': 'true' },
              h('span', { className: 'SN_loadDot' }),
              h('span', { className: 'SN_loadDot' }),
              h('span', { className: 'SN_loadDot' }),
            ),
            h('span', { className: 'SN_loadText' }, t('panel.loadingMore')),
          )
          : null,
      ),
    );
  }

  function renderSkeleton() {
    const cards = [];
    for (let index = 0; index < 8; index += 1) {
      cards.push(h('div', { key: index, className: 'SN_skelCard' }));
    }
    return h('div', { className: 'SN_wall', 'aria-busy': 'true', 'aria-label': t('panel.loading') }, cards);
  }

  function renderContent() {
    if (!view.loaded) {
      if (loadError) {
        return h(CenterState, {
          mark: '!',
          title: t('state.loadErrorTitle'),
          text: formatDiagnostic(t, loadError),
          actionLabel: t('state.loadErrorAction'),
          onAction: handleRefresh,
        });
      }
      return renderSkeleton();
    }
    if (!view.configured) {
      if (view.error) {
        return h(CenterState, {
          mark: '!',
          title: t('state.errorTitle'),
          text: formatDiagnostic(t, view.error),
          actionLabel: t('state.unconfiguredAction'),
          onAction: openSettings,
        });
      }
      return h(CenterState, {
        mark: '⚙',
        title: t('state.unconfiguredTitle'),
        text: t('state.unconfiguredText'),
        actionLabel: t('state.unconfiguredAction'),
        onAction: openSettings,
      });
    }
    if (view.error && view.notes.length === 0) {
      return h(CenterState, {
        mark: '!',
        title: t('state.errorTitle'),
        text: formatDiagnostic(t, view.error),
        actionLabel: t('state.errorAction'),
        onAction: handleRefresh,
      });
    }
    if (search?.query) {
      if (sortedNotes.length) return renderWall();
      return h(CenterState, {
        mark: '⌕', title: t(search.searching ? 'search.loading' : search.searchError ? 'search.error' : 'search.empty'),
        actionLabel: search.searching ? null : t(search.searchError ? 'panel.retry' : 'search.clear'),
        onAction: search.searchError ? search.retrySearch : clearSearch,
      });
    }
    if (view.notes.length === 0) {
      return h(CenterState, {
        mark: '✎',
        title: t('state.emptyTitle'),
        text: t('state.emptyText'),
        actionLabel: t('state.emptyAction'),
        onAction: handleRefresh,
      });
    }
    // 0.18：工作空间里没有便签（仓库其它地方有）→ 说明当前范围，并提供回到「所有」。
    if (workspaceActive && workspaceEmpty) {
      const scoped = workspaceNeedsSubfolders === true;
      const primary = workspacePrimary === true;
      return h(CenterState, {
        mark: scoped ? '⌸' : '✎',
        title: t(scoped ? 'workspace.subfoldersTitle' : 'workspace.emptyTitle', { label: workspaceLabel }),
        text: t(scoped ? 'workspace.subfoldersText' : 'workspace.emptyText', { label: workspaceLabel }),
        actionLabel: t(scoped ? 'workspace.subfoldersAction' : primary ? 'state.emptyAction' : 'workspace.emptyAction'),
        onAction: scoped ? onShowSubfolders : primary ? handleRefresh : onExitWorkspace,
      });
    }
    // 0.13.4：墙上有便签，但当前日期筛选范围内没有 → 给出可操作的空态。
    if (sortedNotes.length === 0) {
      return h(CenterState, {
        mark: '◷',
        title: t('state.dateEmptyTitle'),
        text: t('state.dateEmptyText', { range: dateRangeLabel }),
        actionLabel: t('state.dateEmptyAction'),
        onAction: openDateMenu,
      });
    }
    return renderWall();
  }

  return { renderContent };
}

export { useWallContent };
