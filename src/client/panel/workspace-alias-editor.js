import { React, h } from '../react.js';
import { WORKSPACE_ALIAS_MAX } from './workspace-alias.js';

// Emoji choices and action glyphs from the native workspace alias editor.
const EMOJIS = ['📚', '💡', '📝', '🎯', '🌱', '✨', '💼', '🏠', '🎨', '🔖', '❤️', '🚀', '🧠', '☕', '🌿', '🪴', '🧭', '📌', '🔬', '🎵', '🌙', '☀️', '🗂️', '🛠️', '✍️', '🧪', '🪄', '🧵', '🌈', '⭐'];
const paths = {
  edit: 'm14.5 5.5 4 4M4 20l4.4-1 11-11a2.83 2.83 0 0 0-4-4l-11 11L4 20Z',
  clear: 'm6 6 12 12M18 6 6 18',
  check: 'm5 12.5 4.3 4.2L19 7',
  emoji: 'M22 11.1V12a10 10 0 1 1-10-10h.9M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01M19 2v6m-3-3h6',
};

export function WorkspaceAliasEditor({ entry, t, onSave }) {
  const [draft, setDraft] = React.useState(null);
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const input = React.useRef(null), picker = React.useRef(null), edit = React.useRef(null);
  const path = entry.path === '.' ? t('workspace.vaultRoot') : entry.path;
  const button = (kind, action, props = {}, child) => {
    const label = t('workspace.alias.' + kind);
    const size = kind === 'edit' ? 14 : 16;
    return h('button', { type: 'button', className: 'SN_wsAliasAction SN_wsAlias_' + kind,
      title: label, 'aria-label': label, onClick: action, ...props,
    }, child || h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      h('path', { d: paths[kind], stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })));
  };
  React.useLayoutEffect(() => {
    if (draft !== null) { input.current?.focus(); input.current?.select(); }
  }, [draft !== null]);
  function save(alias, emoji) { onSave(entry.id, alias, emoji); }
  function keydown(event) {
    if (!draft || event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (emojiOpen) { setEmojiOpen(false); picker.current?.focus(); }
      else { setDraft(null); requestAnimationFrame(() => edit.current?.focus()); }
    } else if (event.key === 'Enter' && event.target === input.current) {
      event.preventDefault();
      save(draft.alias, draft.emoji);
    }
  }
  return h('div', { className: 'SN_wsMenuHead', 'data-workspace-alias-editing': draft ? '' : undefined, onKeyDown: keydown },
    h('div', { className: 'SN_wsAliasRow', 'data-editing': String(Boolean(draft)) }, draft
      ? [button('emoji', () => setEmojiOpen(!emojiOpen), { key: 'emoji', ref: picker, 'aria-expanded': emojiOpen }, draft.emoji),
        h('input', { key: 'name', ref: input, className: 'SN_wsAliasInput', value: draft.alias, maxLength: WORKSPACE_ALIAS_MAX,
          placeholder: entry.defaultLabel, 'aria-label': t('workspace.alias.label'),
          onChange: (event) => setDraft({ ...draft, alias: event.target.value }),
        }), button('clear', () => save('', ''), { key: 'clear' }),
        button('check', () => save(draft.alias, draft.emoji), { key: 'save' })]
      : [h('span', { key: 'title', className: 'SN_wsMenuTitle', title: path }, entry.label),
        onSave && button('edit', () => setDraft({ alias: entry.alias || '', emoji: entry.emoji || '' }), { key: 'edit', ref: edit })]),
    emojiOpen && h('div', { className: 'SN_wsAliasEmojis', role: 'group', 'aria-label': t('workspace.alias.emoji') },
      EMOJIS.map((emoji) => h('button', { key: emoji, type: 'button', 'aria-pressed': draft.emoji === emoji,
        onClick: () => { setDraft({ ...draft, emoji }); setEmojiOpen(false); input.current?.focus({ preventScroll: true }); },
      }, emoji))),
    h('span', { className: 'SN_wsMenuPath', title: path }, path));
}
