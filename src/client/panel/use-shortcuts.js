/** 管理浮层快捷键的监听生命周期与 Esc 优先级。 */
import { panelIsVisible } from '../data/visibility.js';
import { React } from '../react.js';

function usePanelShortcuts({
  anyOverlay, archiveConfirm, cancelEditing, closeArchiveConfirm, closeCommentConfirm, closeNoteDrawer, closeSettings,
  commentConfirm, currentDrawerNote, dateMenu, displayMenu, displayWrapRef, editing, noteDrawer, panelRef, pinned, zen = false,
  pinnedUserClosedRef, runDelete, saveEditing, savingSettings, setDateMenu,
  setDisplayMenu, setSortMenu, settingsOpen, sortMenu, sortWrapRef,
}) {
  const keyHandlerRef = React.useRef(null);

  React.useEffect(() => {
    if (!anyOverlay) return undefined;
    const listener = (event) => {
      if (typeof keyHandlerRef.current === 'function') keyHandlerRef.current(event);
    };
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, [anyOverlay]);

  keyHandlerRef.current = function handleGlobalKeyDown(event) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Backspace' && !event.isComposing && event.keyCode !== 229 && !event.defaultPrevented) {
      if (settingsOpen || commentConfirm || archiveConfirm || editing || event.target?.closest?.('input,textarea,[contenteditable]:not([contenteditable="false"])')) return;
      const panel = panelRef.current;
      if (!panel || !panelIsVisible(panel)) return;
      const doc = panel.ownerDocument;
      if (event.target !== doc?.body && !panel.contains(event.target)) return;
      const note = currentDrawerNote();
      if (note) { event.preventDefault(); event.stopPropagation(); runDelete(note); }
      return;
    }
    if (event.key === 'Escape') {
      event.stopPropagation();
      // 0.13 同类评论确认框在最上层：Esc 只关它（§7.7）。
      if (commentConfirm) {
        closeCommentConfirm();
        return;
      }
      if (archiveConfirm) {
        closeArchiveConfirm();
        return;
      }
      if (displayMenu) {
        const wrap = displayWrapRef.current;
        if (wrap?.querySelector('[role="menu"]')?.contains(event.target)) wrap.querySelector('button')?.focus();
        setDisplayMenu(false);
        return;
      }
      if (dateMenu) {
        setDateMenu(false);
        return;
      }
      if (sortMenu) {
        const wrap = sortWrapRef.current;
        if (wrap?.querySelector('[role="menu"]')?.contains(event.target)) wrap.querySelector('button')?.focus();
        setSortMenu(false);
        return;
      }
      if (settingsOpen) {
        if (!savingSettings) closeSettings();
        return;
      }
      if (noteDrawer) {
        if (editing) cancelEditing();
        else if (!zen) {
          // 锁定态用 Esc 主动关闭：本次挂载内不要自动重开（重进面板仍会恢复/选第一篇）。
          if (pinned) pinnedUserClosedRef.current = true;
          closeNoteDrawer();
        }
      }
      return;
    }
    if ((event.metaKey || event.ctrlKey) && (event.key === 's' || event.key === 'S') && editing) {
      event.preventDefault();
      event.stopPropagation();
      saveEditing();
    }
  };

}

function useSearchShortcut({ panelRef, enabled, toggleSearch }) {
  const toggleSearchRef = React.useRef(toggleSearch);
  toggleSearchRef.current = toggleSearch;

  React.useEffect(() => {
    const panel = panelRef.current;
    const doc = panel?.ownerDocument;
    if (!enabled || !doc) return undefined;

    function onKeyDown(event) {
      if (event.key?.toLowerCase() !== 'f' || Boolean(event.metaKey) === Boolean(event.ctrlKey) || event.altKey || event.shiftKey) return;
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || !panelIsVisible(panel)) return;
      const target = event.target;
      if (target !== doc && target !== doc.body && target !== doc.documentElement && !panel.contains(target)) return;
      if (target?.closest?.('input:not(.SN_searchInput),textarea,select,[contenteditable]:not([contenteditable="false"])')) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) toggleSearchRef.current();
    }

    doc.addEventListener('keydown', onKeyDown, true);
    return () => doc.removeEventListener('keydown', onKeyDown, true);
  }, [enabled, panelRef]);
}

export { usePanelShortcuts, useSearchShortcut };
