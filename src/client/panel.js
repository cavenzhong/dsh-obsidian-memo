import { normalizeSendSettings, workspaceDisplayName } from '../shared/send.js';
/** 主面板组合入口：连接数据、编辑和交互 hooks，再组织视图与操作回调。 */
import { useAiModelSelection } from './ai/use-ai-model-selection.js';
import { useComments } from './ai/use-comments.js';
import { useJobNotifications } from './ai/use-job-notifications.js';
import { CaptureComposer } from './capture/composer.js';
import { focusPanelForCapture } from './capture/keyboard.js';
import { ConfirmDialog } from './components/dialogs.js';
import { ToastStack } from './components/feedback.js';
import { useToasts } from './components/use-toasts.js';
import { EMPTY_SETTINGS } from './constants.js';
import { useNotesData } from './data/use-notes-data.js';
import { SelectionMenu } from './deepseek/selection-menu.js';
import { SendMenu } from './deepseek/send-menu.js';
import { useDeepSeekSend } from './deepseek/use-deepseek-send.js';
import { wallInteractions } from './panel/wall-interactions.js';
import { useDshCaptureRequest } from './dsh/capture-state.js';
import { DshCaptureLayer } from './dsh/capture-dialog.js';
import { CardDragOverlay } from './drag/overlay.js';
import { formatDiagnostic } from './i18n/diagnostics.js';
import { useUiLanguage } from './i18n/use-ui-language.js';
import { clearImageCache } from './images/cache.js';
import { clearImageQueue } from './images/queue.js';
import { normalizeCardMinWidth } from '../shared/card-layout.js';
import { renderPanelHeader } from './panel/header.js';
import { buildCardActions } from './panel/card-actions.js';
import { buildNoteDrawerProps } from './panel/note-drawer-props.js';
import { useSelectionMenu } from './panel/use-selection-menu.js';
import { replaceRenamedSummary, replaceSummary } from './panel/note-replacement.js';
import { useHeaderDrag } from './panel/use-header-drag.js';
import { usePanelLayout } from './panel/use-panel-layout.js';
import { useArchiveSchedule } from './panel/use-archive-schedule.js';
import { usePanelShortcuts, useSearchShortcut } from './panel/use-shortcuts.js';
import { useWorkspaceShortcuts } from './panel/use-workspace-shortcuts.js';
import { useWorkspaces } from './panel/use-workspaces.js';
import { WorkspaceBar } from './panel/workspace-bar.js';
import { WorkspacePanes } from './panel/workspace-panes.js';
import { useZenNote, ZenDetailEmpty, ZenWorkspaceList } from './panel/zen-view.js';
import { useZenLayout } from './panel/use-zen-layout.js';
import { React, h } from './react.js';
import { NoteDrawer } from './reader/note-drawer.js';
import { useSidebarWide } from './sidebar-state.js';
import { useCommentActions } from './reader/use-comment-actions.js';
import { useCommentsLayout } from './reader/use-comments-layout.js';
import { useDockOffset } from './reader/use-dock-offset.js';
import { useDrawerLayout } from './reader/use-drawer-layout.js';
import { useNoteEditor } from './reader/use-note-editor.js';
import { usePinnedNote } from './reader/use-pinned-note.js';
import { normalizeTitleMode } from './reader/title-line.js';
import { runtime } from './runtime.js';
import { SettingsDrawer } from './settings/settings-drawer.js';
import { useSettingsDraft } from './settings/use-settings-draft.js';
import { isAbortError } from './utils.js';
import { useWallFileActions } from './panel/use-wall-file-actions.js';
import { useFileHistory } from './panel/use-file-history.js';
import { useSubfolders } from './wall/use-subfolders.js';
import { useCardReveal } from './wall/use-card-reveal.js';
import { useWorkspaceWallModels } from './wall/use-workspace-wall-models.js';
import { useWallFilters } from './wall/use-wall-filters.js';

function StickyNotesPanel(props) {
  const { t, language, changeLanguage, htmlLang } = useUiLanguage(props?.t || runtime?.t, runtime?.locale);
  const tRef = React.useRef(t);

  tRef.current = t;
  const capture = useDshCaptureRequest();
  const sidebarWide = useSidebarWide();
  const panelRef = React.useRef(null);
  // 从侧栏/菜单切换到本面板后焦点仍停在入口按钮上，先交给面板容器；
  // 这样直接按 Enter 就会命中输入岛的聚焦逻辑，不必先点一下面板。
  React.useEffect(() => {
    focusPanelForCapture(panelRef.current, typeof document === 'undefined' ? null : document);
  }, []);
  const {
    resizingDrawer, setResizingDrawer, resizingRef, resizeCleanupRef, pinned,
    effectiveDrawerWidth, startDrawerResize, resetDrawerWidth, setFixedLayout,
  } = useDrawerLayout({ panelRef });
  const [contentLocked, setContentLocked] = React.useState(false);
  const { toasts, dismissToast, pushToast, pushErrorToast } = useToasts({
    openEngineSettings: () => openSettings('folders'), engineSettingsLabel: t('settings.engineOpenSettings'),
  });
  const commentsLayout = useCommentsLayout();
  const refreshingRef = React.useRef(false);
  const actionsRef = React.useRef({});
  const [hoverPath, setHoverPath] = React.useState(null);
  const [backTopByWorkspace, setBackTopByWorkspace] = React.useState({});
  const onBackTopChange = React.useCallback((id, show) => {
    setBackTopByWorkspace((current) => Boolean(current[id]) === show ? current : { ...current, [id]: show });
  }, []);
  const [reveal, setReveal] = React.useState(null);
  const suppressCardOpenRef = React.useRef(false);
  const [wallOpenedAt, setWallOpenedAt] = React.useState(() => Date.now());
  const { view, viewRef, loadError, aliveRef, controllersRef, updateView, request, refreshNow } = useNotesData({
    panelRef,
    onError: pushErrorToast,
    onVisible() {
      const now = Date.now();
      setNowTick(now);
      setWallOpenedAt(now);
    },
    onState(next, prev) {
      jobNotifications.processJobs(next.jobs);
      if (next.revision !== prev.revision && noteDrawerRef.current && !editingRef.current) {
        loadNote(noteDrawerRef.current.path);
      }
    },
  });
  const titleMode = normalizeTitleMode(view.settings && view.settings.titleMode);
  const {
    noteDrawer, noteDrawerRef, editing, editingRef, restoringDraftRef, editTitleMode, bodyDraft, titleDraft, handleTitleChange, savingNote,
    savingNoteRef, taskBusy, closeNoteDrawer, loadNote, openNoteDrawer, handleBodyChange, startEditing, startNewNote,
    toggleTask, reorderTask, cancelEditing, saveEditing, editPositionRef, handleEditPositionChange,
  } = useNoteEditor({
    tRef, aliveRef, controllersRef, request, refreshNow, replaceNote, replaceRenamedNote, pushToast, pushErrorToast,
    titleMode: titleMode, onCreated: handleCreated,
    notesForRestore: view.loaded && view.configured ? view.notes : null,
    onOpen() {
      setSortMenu(false);
      setDateMenu(false);
    },
    onClose() {
      setContentLocked(false);
      setReveal(null);
      if (resizeCleanupRef.current) resizeCleanupRef.current();
      resizeCleanupRef.current = null;
      resizingRef.current = false;
      setResizingDrawer(false);
      commentsLayout.stopCommentsResize();
      commentsLayout.persistCommentsHeight();
    },
  });
  const headerGesture = useHeaderDrag({
    onTap() {
      if (!noteDrawer || pinned || workspaces.zen || contentLocked) return;
      closeNoteDrawer();
    },
    onPress() {
      // 编辑态在顶栏按下只退出编辑，不关抽屉；拖动仍可继续。
      if (workspaces.zen || contentLocked || !(noteDrawer && editingRef.current)) return false;
      suppressCardOpenRef.current = true;
      cancelEditing();
      return true;
    },
  });
  const {
    settingsOpen, settingsDraft, picking, savingSettings, settingsTab, acceptConfigSettings, openSettings,
    closeSettings, patchDraft, patchEmoji, removeEmoji, addEmoji, systemPick,
    saveSettingsDraft,
  } = useSettingsDraft({
    t, tRef, viewRef, updateView, request, refreshNow, aliveRef, panelRef, pushToast, pushErrorToast,
    onOpen() { setSortMenu(false); },
  });
  const jobNotifications = useJobNotifications({ tRef, pushToast, pushErrorToast, onOpenSettings: () => openSettings('ai') });
  const { watchedJobsRef } = jobNotifications;
  const { subfoldersBusy, toggleSubfolders } = useSubfolders({ aliveRef, pushErrorToast, pushToast, refreshNow, request, t, updateView, viewRef });
  const currentSettings = view.settings && typeof view.settings === 'object' ? view.settings : EMPTY_SETTINGS;
  const sendSettings = normalizeSendSettings(currentSettings.deepseekSend);
  const emojis = Array.isArray(currentSettings.emojis) ? currentSettings.emojis : [];
  const deepseek = useDeepSeekSend({ aliveRef, currentSettings, pushErrorToast, request, tRef, titleMode });
  const selection = useSelectionMenu({ aliveRef, deepseek, panelRef, pushErrorToast, pushToast, tRef });
  const aiModel = useAiModelSelection({ notePath: noteDrawer?.path, vaultPath: currentSettings.vaultPath });
  // 0.18 工作空间：标签只做视图筛选；列表按仓库路径存 localStorage，不写仓库。
  const workspaces = useWorkspaces({
    t, tRef, aliveRef, request, viewRef, updateView, refreshNow, pushToast, pushErrorToast,
    noteDrawerRef, closeNoteDrawer, editingRef, restoringDraftRef, fixedLayout: pinned,
  });
  const filters = useWallFilters({ vaultPath: currentSettings.vaultPath, ...workspaces });
  const { setNowTick, sortMenu, dateMenu, setSortMenu, setDateMenu } = filters;
  const zenLayout = useZenLayout({ zen: workspaces.zen, pinned: pinned || contentLocked, panelRef, onClose: closeNoteDrawer });
  const { layout, selectLayout, createInZen, showZenCapture } = usePanelLayout({ workspaces, pinned, setFixedLayout, contentLocked, panelRef, onNewNote: startNewNote });
  const { commentConfirm, localPending, requestComment, closeCommentConfirm, confirmComment } = useComments({
    aliveRef, emojis, pushErrorToast, pushToast, refreshNow, request, setHoverPath, tRef, viewRef, watchedJobsRef,
    noteModelFor: aiModel.noteModelFor,
  });
  const { deletingIndex: deletingCommentIndex, deleteComment } = useCommentActions({
    aliveRef, noteDrawerRef, request, loadNote, refreshNow, replaceNote, pushToast, pushErrorToast, tRef,
  });
  const wallModels = useWorkspaceWallModels({ ...workspaces, ...filters, view });
  const { runDelete, copyNote, runArchive, openInObsidian, picked, deletePicked, mergeCount, mergePicked,
    dragSession, dragSessionRef, dragMotionRef, dragNote, dropAction, dropTargetId, dropTarget, endCardDrag,
    startCardDrag, hoverDragAction, clearDropTarget, deleteDrop, archiveDrop, deepSeekDrop, workspaceDrop,
  } = useWallFileActions({
    aliveRef, closeNoteDrawer, localPending, noteDrawerRef, pushErrorToast, pushToast,
    refreshNow, request, setHoverPath, titleMode, tRef, updateView, viewRef, setDateMenu, setSortMenu,
    panelRef, currentSettings, workspaces, wallModels, locked: Boolean(editing || settingsOpen || commentConfirm || capture), deepseek, editingRef,
  });
  const activeWall = wallModels.find(({ entry }) => entry.id === workspaces.activeId);
  useZenNote({ enabled: workspaces.zen, loaded: view.loaded && !activeWall.searching && !activeWall.searchError, notes: activeWall.sortedNotes, noteDrawerRef,
    editing, editingRef, restoringDraftRef, savingNoteRef, onOpen: openNoteDrawer, onClose: closeNoteDrawer, contentLocked });
  const visibleNotes = React.useMemo(() => activeWall.sortedNotes.concat(
    wallModels.filter((model) => model !== activeWall).flatMap((model) => model.sortedNotes),
  ), [activeWall, wallModels]);
  usePinnedNote({ closeNoteDrawer, editing, editingRef, noteDrawer, noteDrawerRef, openNoteDrawer, pinned, contentLocked, restoringDraftRef, savingNoteRef, sortedNotes: visibleNotes, view, suspended: workspaces.zen || wallModels.some((model) => model.searching || model.searchError) });
  const toggleWallSubfolders = ({ primary, id }) => primary ? toggleSubfolders() : filters.toggleWorkspaceSubfolders(id);
  const { dockRight } = useDockOffset({ effectiveDrawerWidth, noteDrawer, panelRef, pinned: pinned || workspaces.zen });
  useCardReveal(reveal, noteDrawer?.path);
  const archiveSchedule = useArchiveSchedule({ configured: view.configured, settings: currentSettings, openedAt: wallOpenedAt,
    blocked: Boolean(capture || sortMenu || dateMenu || filters.displayMenu || commentConfirm || settingsOpen || editing
      || savingNote || dragNote || deepseek.menu || selection.selectionMenu),
    panelRef, request, refreshNow, t, pushToast, pushErrorToast,
  });
  const archiveConfirm = archiveSchedule.confirmation;
  const anyOverlay = Boolean(sortMenu || dateMenu || filters.displayMenu || commentConfirm || archiveConfirm || settingsOpen || noteDrawer);

  function handleCreated(result, message) {
    if (result && result.note) {
      const prev = viewRef.current;
      if (prev.notes.some((note) => note.path === result.note.path)) replaceNote(result.note);
      else updateView(Object.assign({}, prev, { notes: [result.note].concat(prev.notes) }));
    }
    if (message) pushToast({ text: message, kind: 'success' });
    refreshNow(true);
  }

  function replaceNote(summary) {
    const next = replaceSummary(viewRef.current, summary);
    if (next) updateView(next);
  }

  function replaceRenamedNote(oldPath, summary) {
    const next = replaceRenamedSummary(viewRef.current, oldPath, summary);
    if (next) updateView(next);
  }

  function handleRefresh() {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    Promise.resolve()
      .then(() => request('rescan', {}))
      .then(() => refreshNow(false))
      .catch((error) => {
        if (aliveRef.current && !isAbortError(error)) pushErrorToast(error);
      })
      .then(() => {
        if (!aliveRef.current) return;
        refreshingRef.current = false;
      });
  }

  React.useEffect(() => {
    return () => {
      // 0.13：面板卸载时清空模块级缩略图缓存与图片队列（§7.2/§7.8）。
      clearImageQueue();
      clearImageCache();
    };
  }, []);

  const { handleWallMouseDown, handleWallClick, handleCardOpen, enterCard, leaveCard } = wallInteractions({
    noteDrawer, noteDrawerRef, pinned, contentLocked, editingRef, cancelEditing, closeNoteDrawer, openNoteDrawer,
    setReveal, suppressCardOpenRef, dragSessionRef, setHoverPath,
  });

  function currentDrawerNote() {
    const current = noteDrawerRef.current;
    if (!current) return null;
    return viewRef.current.notes.find((item) => item.path === current.path)
      || current.full
      || current.summary
      || null;
  }

  usePanelShortcuts({
    anyOverlay: !capture && anyOverlay, cancelEditing, closeCommentConfirm, closeNoteDrawer, closeSettings,
    archiveConfirm, closeArchiveConfirm: archiveSchedule.cancel, commentConfirm, currentDrawerNote, dateMenu, displayMenu: filters.displayMenu, displayWrapRef: filters.displayWrapRef, editing, noteDrawer, panelRef, pinned, zen: workspaces.zen,
    contentLocked, runDelete, saveEditing, savingSettings, setDateMenu,
    setDisplayMenu: filters.setDisplayMenu, setSortMenu, settingsOpen, sortMenu, sortWrapRef: filters.sortWrapRef,
  });

  useFileHistory({ panelRef, aliveRef, noteDrawerRef, closeNoteDrawer, loadNote, refreshNow, request, pushToast, pushErrorToast, tRef,
    enabled: Boolean(view.configured && !capture && !settingsOpen && !editing && !savingNote && !commentConfirm && !archiveConfirm && !dragNote && !deepseek.menu && !selection.selectionMenu),
  });
  useSearchShortcut({ panelRef, toggleSearch: filters.toggleSearch,
    enabled: !capture && view.configured && !editing && !settingsOpen && !commentConfirm && !archiveConfirm && !dragNote && !deepseek.menu && !selection.selectionMenu,
  });
  useWorkspaceShortcuts({ panelRef,
    enabled: !capture && currentSettings.workspaceShortcutsEnabled !== false && Boolean(view.configured && currentSettings.vaultPath && currentSettings.notesDir) && !editing && !settingsOpen && !commentConfirm
      && !sortMenu && !dateMenu && !filters.displayMenu && !archiveConfirm && !dragNote && !deepseek.menu && !selection.selectionMenu,
    entries: workspaces.entries,
    onSelect: workspaces.select,
    onToggle: !workspaces.zen && workspaces.entries.length > 1 ? () => selectLayout(layout === 'split' ? 'memo' : 'split') : undefined,
  });

  actionsRef.current = buildCardActions({ t, onOpen: handleCardOpen, onPreset: requestComment, onCardEnter: enterCard, onCardLeave: leaveCard,
    onToggleSelection: picked.toggle, onClearSelection: picked.clear, onOpenObsidian: openInObsidian, onCopy: copyNote, onDelete: runDelete, onDragStart: startCardDrag,
    onDragEnd: () => endCardDrag(), onDeepSeek: (note, anchor) => deepseek.requestSend(note, anchor) });
  const errorBanner = view.loaded
    ? formatDiagnostic(t, loadError || (view.notes.length > 0 ? view.error : null))
    : null;
  const drawerNote = noteDrawer ? (view.notes.find((item) => item.path === noteDrawer.path) || noteDrawer.full || noteDrawer.summary || null) : null;
  const drawerPending = noteDrawer ? (localPending[noteDrawer.path] || (drawerNote && drawerNote.pending) || null) : null;
  const noteDrawerProps = noteDrawer
    ? buildNoteDrawerProps({
      t, drawer: noteDrawer, editing, bodyDraft, saving: savingNote, drawerWidth: effectiveDrawerWidth,
      resizing: resizingDrawer, pinned: workspaces.zen || pinned, contentLocked, zen: workspaces.zen, paper: workspaces.paperForNote(drawerNote), emojis,
      pending: drawerPending,
      onComment: (emoji) => requestComment(currentDrawerNote(), emoji),
      archived: currentDrawerNote()?.archived === true,
      onArchive: () => runArchive(currentDrawerNote()),
      onOpenObsidian: () => openInObsidian(currentDrawerNote()),
      onCopy: picked.paths.size > 1 && picked.paths.has(noteDrawer.path) ? undefined : () => copyNote(currentDrawerNote()),
      onDelete: () => runDelete(currentDrawerNote()),
      onDeepSeek: (anchor) => deepseek.requestSend(currentDrawerNote(), anchor),
      commentsLayout, deletingIndex: deletingCommentIndex, onDeleteComment: deleteComment,
      onTogglePinned: () => setContentLocked((locked) => !locked), onToggleTask: toggleTask, onReorderTask: reorderTask, taskBusy,
      titleDraft, titleMode: editTitleMode, onTitleChange: handleTitleChange,
      onResizeStart: startDrawerResize, onResizeReset: resetDrawerWidth, onClose: closeNoteDrawer,
      onRetry: () => loadNote(noteDrawer.path), onStartEdit: startEditing, onBodyChange: handleBodyChange,
      editPositionRef, onEditPositionChange: handleEditPositionChange, onSave: saveEditing, onCancelEdit: cancelEditing,
    })
    : null;
  const workspaceBar = currentSettings.vaultPath && currentSettings.notesDir
    ? h(WorkspaceBar, {
      t: t,
      entries: workspaces.entries,
      activeId: workspaces.activeId, zen: workspaces.zen,
      searchOpen: activeWall.controls?.searchOpen, onToggleSearch: filters.toggleSearch, searchDisabled: !view.configured,
      visibleIds: workspaces.paneEntries.map(({ id }) => id),
      vaultPath: currentSettings.vaultPath,
      notesDir: currentSettings.notesDir,
      request: request,
      history: currentSettings.folderHistory,
      dragActive: Boolean(dragNote),
      dropId: dropAction === 'workspace' ? dropTargetId : null,
      onSelect: workspaces.select,
      onAdd: workspaces.add,
      onRemove: workspaces.remove,
      onSetColor: workspaces.setColor,
      onSetAlias: workspaces.setAlias,
      onReorder: workspaces.reorder,
      onHoverWorkspace: (entry, anchor) => hoverDragAction('workspace', entry.id, anchor),
      onClearWorkspaceHover: clearDropTarget,
      onDropWorkspace: workspaceDrop,
    })
    : null;
  const confirmEmoji = commentConfirm
    ? emojis.find((item) => item && item.id === commentConfirm.emojiId) || null
    : null;
  const confirmEmojiLabel = confirmEmoji ? (confirmEmoji.label || confirmEmoji.emoji || '') : '';

  return h('div', {
    className: 'SN_panel',
    'data-sticky-notes': '', lang: htmlLang,
    'data-card-dragging': dragNote ? 'true' : 'false',
    'data-resizing': resizingDrawer || zenLayout.resizing ? 'true' : 'false',
    'data-sidebar-wide': sidebarWide === null ? undefined : (sidebarWide ? 'true' : 'false'),
    'data-zen': workspaces.zen ? 'true' : 'false', 'data-layout': layout,
    ref: panelRef,
    onContextMenu: selection.handlePanelContextMenu,
    role: 'region',
    tabIndex: -1,
    'aria-label': t('panel.title'),
  },
    renderPanelHeader({
      ...filters, model: activeWall, searchControls: filters, layout, onLayout: selectLayout, canSplit: workspaces.entries.length > 1,
      includeSubfolders: activeWall.entry.primary ? currentSettings.includeSubfolders !== false : filters.includeSubfolders, openSettings, settingsOpen, subfoldersBusy: activeWall.entry.primary && subfoldersBusy,
      t, toggleSubfolders: () => toggleWallSubfolders(activeWall.entry), view, workspaceBar,
      onHeaderPointerDown: headerGesture.onHeaderPointerDown,
      onHeaderPointerMove: headerGesture.onHeaderPointerMove,
      onHeaderPointerUp: headerGesture.onHeaderPointerUp,
      onHeaderPointerCancel: headerGesture.onHeaderPointerCancel,
      onHeaderClick: headerGesture.onHeaderClick,
    }),
    errorBanner ? h('div', { className: 'SN_banner' },
      h('span', { className: 'SN_bannerText', title: errorBanner }, errorBanner),
      h('button', { type: 'button', className: 'SN_textBtn', onClick: handleRefresh }, t('panel.retry')),
    ) : null,
    // 0.13 面板锁（§7.3）：锁定 = SN_body flex row，抽屉作为普通 flex 子项与墙并排。
    h('div', { className: 'SN_body', 'data-pinned': pinned ? 'true' : 'false',
      style: workspaces.zen ? { gridTemplateColumns: 'minmax(0,' + zenLayout.split + 'fr) minmax(0,' + (1 - zenLayout.split) + 'fr)' } : undefined },
      h('div', { className: 'SN_wallWrap', 'data-capture': view.configured ? 'true' : 'false', style: { '--sn-dock-right': dockRight + 'px',
        '--sn-card-min-width': normalizeCardMinWidth((settingsOpen ? settingsDraft : currentSettings)?.cardMinWidth) + 'px' } },
        workspaces.zen
          ? h(ZenWorkspaceList, { model: activeWall, selectedPath: noteDrawer?.path, actionsRef, dragNote, dragPaths: dragSession?.paths, batchPaths: picked.paths, searchControls: filters,
            onCreate: view.configured ? createInZen : undefined,
            onOpen: (note) => {
              if (contentLocked || note.path === noteDrawerRef.current?.path) return;
              if (editingRef.current || restoringDraftRef.current) pushToast({ text: t('workspace.zenFinishEditing'), kind: 'info' });
              else openNoteDrawer(note);
            }, t })
          : h(WorkspacePanes, {
            key: currentSettings.vaultPath || '', models: wallModels, activeId: workspaces.activeId,
            onSelect: workspaces.select, split: workspaces.split, onSplit: workspaces.setSplit,
            wallProps: { actionsRef, aliveRef, dragNote, dragPaths: dragSession?.paths, batchPaths: picked.paths, onBatchSelect: picked.select, onBatchDelete: deletePicked, emojis, searchControls: filters,
              handleRefresh, handleWallClick, handleWallMouseDown, hoverPath, loadError, localPending, noteDrawer,
              onBackTopChange, onShowSubfolders: (entry, controls) => {
                if (controls.displayEnabled === false || (!entry.primary && controls.includeSubfolders === false)) filters.enableDisplay(entry.id);
                if (entry.primary && currentSettings.includeSubfolders === false) toggleWallSubfolders(entry);
              }, openSettings, setDateMenu, t, view,
              workspacePaperForNote: workspaces.paperForNote },
          }),
        h(CaptureComposer, {
          t, enabled: view.configured, zen: workspaces.zen, showZenCapture, imageCompression: currentSettings.imageCompression, titleMode: titleMode,
          mergeCount, onMerge: mergePicked,
          dragNote, dropAction, dragCount: dragSession?.notes.length,
          onDragHover: hoverDragAction, onArchiveDrop: archiveDrop, onDeleteDrop: deleteDrop, onDeepSeekDrop: deepSeekDrop,
          captureWorkspace: wallModels.length === 2 ? workspaces.activeEntry.label : '',
          showBackTop: Boolean(backTopByWorkspace[workspaces.activeId]),
          onBackTop: () => panelRef.current?.querySelector('.SN_workspacePane[data-current="true"] .SN_wall')?.scrollTo({ top: 0, behavior: 'smooth' }),
          onCreate: (payload) => request('createNote', Object.assign({}, payload, { targetDir: workspaces.captureTarget })),
          onCreated: handleCreated,
          onError: pushErrorToast,
        }),
      ),
      (pinned || workspaces.zen) && noteDrawerProps ? h(NoteDrawer, { ...noteDrawerProps, key: 'inline', inline: true, zen: workspaces.zen }) : null,
      (pinned || workspaces.zen) && !noteDrawerProps ? h('section', { className: 'SN_zenDetail' + (layout === 'fixed' ? ' SN_fixedDetail' : ''),
        style: layout === 'fixed' && effectiveDrawerWidth ? { width: effectiveDrawerWidth + 'px' } : undefined }, h(ZenDetailEmpty, { t })) : null,
      workspaces.zen ? h('div', { className: 'SN_zenDivider', role: 'separator', tabIndex: 0,
        'aria-label': t('workspace.zenResize'), 'aria-orientation': 'vertical',
        'aria-valuemin': 20, 'aria-valuemax': 50, 'aria-valuenow': Math.round(zenLayout.split * 100),
        'data-sn-drag-ignore': 'true', style: { left: (zenLayout.split * 100) + '%' },
        onPointerDown: zenLayout.startResize, onDoubleClick: zenLayout.reset, onKeyDown: zenLayout.onKeyDown,
      }) : null,
    ),
    // 浮动抽屉以整个面板为定位边界，单屏和双屏都从顶栏右侧开始。
    !pinned && !workspaces.zen && noteDrawerProps ? h(NoteDrawer, { ...noteDrawerProps, key: 'overlay', inline: false }) : null,
    deepseek.menu
      ? h(SendMenu, {
        t: t,
        menu: deepseek.menu,
        workspaces: deepseek.workspaces,
        defaultId: deepseek.workspaces.defaultId,
        sending: deepseek.sending,
        onChoose: deepseek.chooseWorkspace,
        onFormat: deepseek.chooseFormat,
        onClose: deepseek.closeMenu,
      })
      : null,
    selection.selectionMenu
      ? h(SelectionMenu, {
        t: t,
        menu: selection.selectionMenu,
        onCopy: selection.copySelection,
        onSend: selection.sendSelection,
        onClose: selection.closeSelection,
      })
      : null,
    capture && h(DshCaptureLayer, { key: capture.id, capture, t, settings: currentSettings, workspaces, request, onCreated: handleCreated,
      onOpenSettings: () => openSettings('folders') }),
    h(ToastStack, { toasts, onDismiss: dismissToast, t }),
    dragNote ? h(CardDragOverlay, { note: dragNote, count: dragSession.notes.length, point: dragSession.point, motionRef: dragMotionRef, zen: workspaces.zen, action: dropAction,
      stack: dragSession.notes.slice(1, 4).map(note => ({ note, paper: workspaces.paperForNote(note) })),
      allArchived: dragSession.notes.every(note => note.archived === true),
      workspaceLabel: dropAction === 'workspace' ? workspaces.labelFor(dropTargetId) : dropAction === 'host'
        ? workspaceDisplayName(deepseek.workspaces.items.find(item => item.workspaceId === dropTargetId), t('send.defaultWorkspace')) : '',
      hostKind: dropAction === 'host' ? dropTarget?.hostKind : undefined,
      sendFormat: sendSettings.format,
      plan: dragSession.plan,
      metaKey: dragSession.metaKey === true,
      altKey: dragSession.altKey === true,
      deepSeekSkipMenu: sendSettings.skipMenu,
      paper: workspaces.paperForNote(dragNote),
      t }) : null,
    settingsOpen && settingsDraft
      ? h(SettingsDrawer, {
        t, language, onLanguageChange: changeLanguage, zen: workspaces.zen,
        currentSettings, archiveRevision: view.revision, onArchiveMigrated: () => refreshNow(false),
        draft: settingsDraft, version: view.version, request, initialTab: settingsTab, onConfigSettings: acceptConfigSettings,
        firstSetup: !currentSettings.vaultPath || !currentSettings.notesDir,
        modelNote: drawerNote && noteDrawer?.path ? { title: drawerNote.title || drawerNote.name || noteDrawer.path.split('/').pop(),
          value: aiModel.noteModel, onChange: aiModel.onNoteModelChange } : null,
        deepseekWorkspaces: deepseek.workspaces,
        deepseekDefaultId: deepseek.workspaces.defaultId,
        deepseekPrimaryId: deepseek.workspaces.primaryId,
        picking: picking,
        saving: savingSettings,
        onPatch: patchDraft,
        onPick: systemPick,
        onPatchEmoji: patchEmoji,
        onRemoveEmoji: removeEmoji,
        onAddEmoji: addEmoji,
        onSave: saveSettingsDraft,
        onCancel: closeSettings,
      })
      : null,
    // 0.13 同类评论确认（§7.7）：确认后才发 comment。
    commentConfirm
      ? h(ConfirmDialog, {
        t: t,
        title: t('comment.confirmTitle'),
        text: t('comment.confirmText', { label: confirmEmojiLabel }),
        confirmLabel: t('comment.confirmAgain'),
        cancelLabel: t('comment.cancel'),
        onConfirm: confirmComment,
        onCancel: closeCommentConfirm,
      })
      : null,
    archiveConfirm ? h(ConfirmDialog, {
      title: t('settings.archiveScheduleTitle'),
      text: t('settings.archiveConfirm', { path: currentSettings.archiveDir, count: archiveConfirm.count }),
      confirmLabel: t('settings.archiveConfirmAction'), cancelLabel: t('settings.cancel'),
      onConfirm: archiveSchedule.confirm, onCancel: archiveSchedule.cancel,
    }) : null,
  );
}

export { StickyNotesPanel };
