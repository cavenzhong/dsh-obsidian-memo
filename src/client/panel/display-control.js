import { h } from '../react.js';
import { LeafIcon, NoteGlyphIcon, RightPaneIcon, SplitViewIcon } from '../components/icons.js';
import { WallToolIcon } from './wall-tool-icon.js';

export function DisplayControl({ t, view, displayEnabled, displayMenu, displayWrapRef, setDisplayMenu, scheduleDisplayMenuClose,
  toggleDisplayEnabled, showArchived, toggleShowArchived, includeSubfolders, toggleSubfolders, subfoldersBusy,
  layout, onLayout, canSplit }) {
  function openFromKeyboard(event) {
    event.preventDefault();
    setDisplayMenu(true);
    requestAnimationFrame(() => displayWrapRef.current?.querySelector('[role="menu"] button:not(:disabled)')?.focus());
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
        if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const options = [...event.currentTarget.querySelectorAll('button:not(:disabled)')];
        if (!options.length) return;
        event.preventDefault();
        const index = options.indexOf(event.target);
        const step = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + step + options.length) % options.length;
        options[next].focus();
      },
    },
      h('div', { className: 'SN_displayLayouts', role: 'group', 'aria-label': t('display.layout') },
        h('div', { className: 'SN_displayLayoutLabel', 'aria-hidden': 'true' }, t('display.layout')),
        h('div', { className: 'SN_displayLayoutRow' },
          [['memo', NoteGlyphIcon], ['fixed', RightPaneIcon], ['split', SplitViewIcon], ['zen', LeafIcon]].map(([id, Icon]) => {
            const disabled = !view.configured || (id === 'split' && !canSplit);
            const label = t('display.' + id);
            return h('button', { key: id, type: 'button', className: 'SN_iconBtn SN_displayLayout', role: 'menuitemradio',
              'aria-checked': layout === id, 'aria-label': label, 'data-active': String(layout === id), disabled,
              title: id === 'split' && view.configured && !canSplit ? t('workspace.splitUnavailable') : label,
              'aria-keyshortcuts': id === 'split' && !disabled ? 'Meta+;' : undefined,
              onClick: () => onLayout(id),
            }, h(Icon, { size: 16 }));
          }),
        ),
      ),
      h('div', { className: 'SN_displayDivider', role: 'separator' }),
      [
        ['panel.subfolders', includeSubfolders, toggleSubfolders, subfoldersBusy],
        ['display.archived', showArchived, toggleShowArchived, false],
      ].map(([label, checked, toggle, disabled]) => h('button', {
        key: label, type: 'button', role: 'menuitemcheckbox', className: 'SN_sortItem',
        'aria-checked': checked, disabled: !view.loaded || disabled, onClick: toggle,
      }, h('span', { className: 'SN_checkBox', 'data-checked': checked, 'aria-hidden': 'true' }, checked ? '✓' : ''), t(label)))),
  ) : null);
}
