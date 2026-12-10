/** 卡片操作回调的稳定集合；面板每轮把最新回调写进 actionsRef。 */
function buildCardActions(actions) {
  return {
    t: actions.t,
    onOpen: actions.onOpen,
    onToggleSelection: actions.onToggleSelection,
    onClearSelection: actions.onClearSelection,
    onPreset: actions.onPreset,
    onCardEnter: actions.onCardEnter,
    onCardLeave: actions.onCardLeave,
    onOpenObsidian: actions.onOpenObsidian,
    onCopy: actions.onCopy,
    onDelete: actions.onDelete,
    onDragStart: actions.onDragStart,
    onDragEnd: actions.onDragEnd,
    onDeepSeek: actions.onDeepSeek,
  };
}

export { buildCardActions };
