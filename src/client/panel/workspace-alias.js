export const WORKSPACE_ALIAS_MAX = 80
const emojiSegments = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null

export function normalizeWorkspaceAlias(value) {
  const { alias, emoji } = value ?? {}
  const name = typeof alias === 'string' ? alias.trim().slice(0, WORKSPACE_ALIAS_MAX).replace(/[\uD800-\uDBFF]$/, '') : ''
  const icon = typeof emoji === 'string' ? emoji.trim() : ''
  const firstEmoji = icon && (emojiSegments ? emojiSegments.segment(icon)[Symbol.iterator]().next().value.segment : [...icon].slice(0, 2).join(''))
  return { ...(name && { alias: name }), ...(firstEmoji && { emoji: firstEmoji }) }
}

export function withWorkspaceAlias(entry, defaultLabel) {
  return { ...entry, defaultLabel, label: [entry.emoji, entry.alias || defaultLabel].filter(Boolean).join(' ') };
}
