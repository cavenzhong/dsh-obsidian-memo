import { h } from '../react.js';
import { WallToolIcon } from './wall-tool-icon.js';

export function DisplayControl({ t, view, displayEnabled, displayMenu, displayWrapRef, setDisplayMenu, scheduleDisplayMenuClose,
  toggleDisplayEnabled, showArchived, toggleShowArchived, includeSubfolders, toggleSubfolders, subfoldersBusy }) {
  function openFromKeyboard(event) {
    event.preventDefault();
    setDisplayMenu(true);
    requestAnimationFrame(() => displayWrapRef.current?.querySelector('[role="menuitemcheckbox"]:not(:disabled)')?.focus());
  }
  return h('div', { className: 'SN_sortWrap SN_displayGroup', ref: displayWrapRef,
    onPointerEnter: (event) => { if (event.pointerType === 'mouse' && !event.buttons) setDisplayMenu(true); },
    onPointerLeave: (event) => { if (event.pointerType === 'mouse') scheduleDisplayMenuClose(); },
    onBlur: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDisplayMenu(false); },
    onKeyDown: (event) => {
      if (event.key !== 'Escape' || !displayMenu || event.isComposing) return;
      event.stopPropagation();
      setDisplayMenu(false);
      displayWrapRef.current?.querySelector('button')?.focus();
    },
  },
  h('button', { type: 'button', className: 'SN_iconBtn', disabled: !view.loaded,
    'data-active': String(displayEnabled), 'aria-pressed': displayEnabled,
    'aria-haspopup': 'menu', 'aria-expanded': displayMenu,
    'aria-label': t('display.label'), title: t('display.hint'),
    onContextMenu: openFromKeyboard,
    onKeyDown: (event) => { if (event.key === 'ArrowDown') openFromKeyboard(event); },
    onClick: toggleDisplayEnabled,
  }, h(WallToolIcon, { kind: 'display' })),
  displayMenu ? h('div', { className: 'SN_headerMenuBridge', 'data-no-window-drag': '' },
    h('div', { className: 'SN_sortMenu', role: 'menu', 'aria-label': t('display.label'),
      onKeyDown: (event) => {
        if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        const options = [...event.currentTarget.querySelectorAll('button:not(:disabled)')];
        if (!options.length) return;
        event.preventDefault();
        const index = options.indexOf(event.target);
        const step = event.key === 'ArrowUp' ? -1 : 1;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + step + options.length) % options.length;
        options[next].focus();
      },
    },
      [
        ['panel.subfolders', includeSubfolders, toggleSubfolders, subfoldersBusy],
        ['display.archived', showArchived, toggleShowArchived, false],
      ].map(([label, checked, toggle, disabled]) => h('button', {
        key: label, type: 'button', role: 'menuitemcheckbox', className: 'SN_sortItem',
        'aria-checked': checked, disabled: !view.loaded || disabled, onClick: toggle,
      }, h('span', { className: 'SN_checkBox', 'data-checked': checked, 'aria-hidden': 'true' }, checked ? '✓' : ''), t(label)))),
  ) : null);
}
