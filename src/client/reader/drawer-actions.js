/** 阅读操作栏：常用动作直达，低频动作放在可悬停、点击和键盘操作的菜单里。 */
import { ActionIcon, DeepSeekIcon, MoreIcon, ObsidianIcon } from '../components/icons.js';
import { React, h } from '../react.js';

function DrawerActions({ actions, canEdit, onEdit, t }) {
  const [more, setMore] = React.useState(null);
  const triggerRef = React.useRef(null), menuRef = React.useRef(null), focusEdgeRef = React.useRef(null);
  React.useLayoutEffect(() => {
    if (more && focusEdgeRef.current) {
      const items = menuRef.current?.querySelectorAll('button:not(:disabled)');
      const index = focusEdgeRef.current === 'last' ? (items?.length || 0) - 1 : 0;
      focusEdgeRef.current = null;
      items?.[index]?.focus();
    }
  }, [more]);
  const label = t('drawer.more');
  const icon = (kind) => kind === 'deepseek' ? h(DeepSeekIcon, { size: 15 })
    : kind === 'more' ? h(MoreIcon) : h(ActionIcon, { kind, size: 15 });
  const button = (kind, text, props) => h('button', {
    key: kind, type: 'button', className: 'SN_drawerActionBtn' + (kind === 'deepseek' ? ' SN_deepseekAction' : ''),
    'aria-label': text, ...props,
  }, icon(kind), (kind !== 'more' || !more) ? h('span', { className: 'SN_aiLabel', 'aria-hidden': 'true' }, text) : null);
  function close(restoreFocus = false) {
    focusEdgeRef.current = null;
    setMore(null);
    if (restoreFocus) triggerRef.current?.focus();
  }
  function handleKeyDown(event) {
    if (event.key === 'Escape' && more) {
      event.preventDefault(); event.stopPropagation(); close(true);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault(); event.stopPropagation();
    if (!more) { focusEdgeRef.current = event.key === 'ArrowUp' ? 'last' : 'first'; setMore('open'); return; }
    const items = Array.from(menuRef.current?.querySelectorAll('button:not(:disabled)') || []);
    if (!items.length) return;
    const current = items.indexOf(event.target);
    const next = current < 0 ? (event.key === 'ArrowDown' ? 0 : items.length - 1)
      : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  }
  return h('div', { className: 'SN_drawerActions' },
    h('div', { className: 'SN_drawerActionLeft' }, h('div', { className: 'SN_drawerActionTop' },
      button('archive', t(actions.archived ? 'card.unarchive' : 'card.archive'), { onClick: actions.onArchive, disabled: Boolean(actions.pending) }),
      button('deepseek', t('send.action'), { onClick: (event) => actions.onDeepSeek(event.currentTarget) }),
      button('edit', t('drawer.edit'), { onClick: onEdit, disabled: !canEdit }),
      h('div', {
        className: 'SN_drawerMore', onKeyDown: handleKeyDown,
        onMouseEnter: () => setMore((current) => current || 'hover'),
        onMouseLeave: () => { if (!menuRef.current?.contains(menuRef.current.ownerDocument?.activeElement)) close(); },
        onBlur: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); },
      },
        button('more', label, { ref: triggerRef, 'aria-haspopup': 'menu', 'aria-expanded': Boolean(more),
          onClick(event) {
            if (more === 'open') close();
            else { focusEdgeRef.current = event.detail === 0 ? 'first' : null; setMore('open'); }
          } }),
        more ? h('div', { className: 'SN_drawerMoreBridge' }, h('div', { className: 'SN_drawerMoreMenu', ref: menuRef, role: 'menu', 'aria-label': label },
          [['copy', t('drawer.copy'), actions.onCopy, false], ['delete', t('card.delete'), actions.onDelete, Boolean(actions.pending)]]
            .filter(([kind]) => kind !== 'copy' || actions.onCopy)
            .map(([kind, text, action, disabled]) => h('button', { key: kind, type: 'button', role: 'menuitem', disabled,
              className: 'SN_drawerMoreItem' + (kind === 'delete' ? ' SN_drawerDeleteBtn' : ''),
              ...(kind === 'copy' ? { title: text, 'aria-label': text } : {}),
              onClick: () => { close(true); action(); },
            }, icon(kind), kind === 'delete' ? h('span', null, text) : null)),
        )) : null,
      ),
    )),
    h('button', { type: 'button', className: 'SN_mini SN_obsidianBtn', 'aria-label': t('card.obsidian'), onClick: actions.onOpenObsidian },
      h(ObsidianIcon), h('span', { className: 'SN_obsidianText' }, t('card.obsidian'))),
  );
}

export { DrawerActions };
