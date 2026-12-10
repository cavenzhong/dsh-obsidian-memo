/** Search controls shared by the header, note walls and Zen toolbar. */
import { SearchIcon } from '../components/icons.js';
import { WallToolIcon } from '../panel/wall-tool-icon.js';
import { h } from '../react.js';
import { SEARCH_QUERY_LIMIT } from '../../shared/note-search.js';

function SearchToggle({ open, onToggle, disabled, inline, header, t }) {
  const label = t(open ? 'search.hide' : 'search.show');
  return h('button', {
    type: 'button', className: 'SN_iconBtn SN_searchToggle', 'data-active': inline ? undefined : String(Boolean(open)),
    'aria-pressed': Boolean(open), 'aria-label': label, 'aria-keyshortcuts': 'Meta+F Control+F', title: label, disabled, onClick: onToggle,
    // Keep the input focused until click handles closing; otherwise blur can close it before click and reopen it.
    onMouseDown: inline && open ? (event) => { if (event.button === 0) event.preventDefault(); } : undefined,
  }, header ? h(WallToolIcon, { kind: 'search' }) : h(SearchIcon));
}

function SearchBar({ text, label, onChange, onEmptyBlur, focusInput, inline, t }) {
  let input;
  function clear() {
    onChange('');
    input?.focus();
  }
  return h('div', { className: inline ? 'SN_searchInline' : 'SN_searchBar', role: 'search', 'aria-label': label },
    inline ? null : h(SearchIcon, { size: 16 }),
    h('input', {
      ref: (node) => { input = node; focusInput?.(node); },
      type: 'search', value: text, maxLength: SEARCH_QUERY_LIMIT, className: 'SN_searchInput',
      placeholder: t('search.placeholder'), 'aria-label': t('search.placeholder'), autoComplete: 'off',
      onChange: (event) => onChange(event.target.value),
      onBlur: onEmptyBlur ? (event) => { if (!event.currentTarget.value.trim()) onEmptyBlur(); } : undefined,
      onKeyDown(event) {
        if (event.key === 'Escape' && text && !event.nativeEvent?.isComposing) {
          event.preventDefault(); event.stopPropagation(); clear();
        }
      },
    }),
    (inline ? text.trim() : text) ? h('button', { type: 'button', className: 'SN_searchClear', onClick: clear,
      'aria-label': t('search.clear'), title: t('search.clear'),
    }, h('svg', { width: 10, height: 10, viewBox: '0 0 12 12', 'aria-hidden': 'true' },
      h('path', { d: 'M3 3l6 6m0-6-6 6', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
    )) : null,
  );
}

function renderWorkspaceSearch(model, { changeSearch, closeEmptySearch, focusSearch, inline, t }) {
  return model?.controls?.searchOpen ? h(SearchBar, {
    text: model.controls.searchText, label: t('search.workspace', { label: model.entry.label }), inline, t,
    onChange: (text) => changeSearch(model.entry.id, text),
    onEmptyBlur: inline ? () => closeEmptySearch(model.entry.id) : undefined,
    focusInput: (input) => focusSearch(model.entry.id, input),
  }) : null;
}

export { SearchToggle, renderWorkspaceSearch };
