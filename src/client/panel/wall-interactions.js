/** 墙面点击、卡片悬停与阅读抽屉联动。 */
export function wallInteractions({
  noteDrawer, noteDrawerRef, pinned, contentLocked, editingRef, cancelEditing, closeNoteDrawer, openNoteDrawer,
  setReveal, suppressCardOpenRef, dragSessionRef, setHoverPath,
}) {
  function handleWallMouseDown() {
    if (contentLocked) return;
    if (noteDrawer && editingRef.current) {
      suppressCardOpenRef.current = true;
      cancelEditing();
    } else {
      suppressCardOpenRef.current = false;
    }
  }

  function handleWallClick(event) {
    if (suppressCardOpenRef.current) {
      suppressCardOpenRef.current = false;
      return;
    }
    if (event.target !== event.currentTarget) return;
    if (!noteDrawer || pinned || contentLocked) return;
    closeNoteDrawer();
  }

  function handleCardOpen(note, node) {
    if (!note || contentLocked) return;
    if (suppressCardOpenRef.current) {
      suppressCardOpenRef.current = false;
      return;
    }
    const current = noteDrawerRef.current;
    if (current && current.path === note.path) {
      if (!pinned) closeNoteDrawer();
      else if (node) setReveal({ path: note.path, node });
      return;
    }
    setReveal(node ? { path: note.path, node } : null);
    openNoteDrawer(note);
  }

  function enterCard(note) {
    // 抽屉打开时也记录 hover：menuVisible 已用 !drawerOpen 屏蔽菜单，
    // 但关闭抽屉的那一刻 hoverPath 必须正好是鼠标/焦点所在的卡片（见 0.13.4 P1/P2 修复）。
    if (!note || note.pending || dragSessionRef.current) return;
    setHoverPath((current) => (current && current.path === note.path ? current : { path: note.path }));
  }

  function leaveCard(note, keepForFocus) {
    // keepForFocus：鼠标移出但焦点仍在卡片内 → 不收起菜单（否则图片预览会闪一下）。
    if (keepForFocus === true || dragSessionRef.current) return;
    setHoverPath((current) => {
      if (!current) return current;
      if (note && current.path !== note.path) return current;
      return null;
    });
  }

  return { handleWallMouseDown, handleWallClick, handleCardOpen, enterCard, leaveCard };
}
