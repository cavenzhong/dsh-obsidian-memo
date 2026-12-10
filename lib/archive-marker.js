import { isMap, isScalar, parseDocument, stringify } from 'yaml'
import { failure } from './files.js'

import { DEFAULT_ARCHIVE_KEYS, defaultArchiveKey } from '../src/shared/archive.js'

function readFrontmatter(text) {
  const opening = /^(\uFEFF?---[ \t]*)(\r?\n)/u.exec(text)
  if (!opening) return null
  const rest = text.slice(opening[0].length)
  const closing = /^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/mu.exec(rest)
  if (!closing) return null
  const yaml = rest.slice(0, closing.index)
  return { opening: opening[0], eol: opening[2], yaml, tail: rest.slice(closing.index), doc: parseDocument(yaml) }
}

function archivePair(doc, name) {
  return isMap(doc.contents) && doc.contents.items.find(({ key }) =>
    isScalar(key) && typeof key.value === 'string' && key.value.toLowerCase() === name.toLowerCase())
}

function marked(pair) {
  return Boolean(pair && isScalar(pair.value) && pair.value.value === true)
}

export function isArchivedNote(text, key) {
  const frontmatter = readFrontmatter(text)
  return Boolean(frontmatter && !frontmatter.doc.errors.length && (key ? [key] : DEFAULT_ARCHIVE_KEYS).some(name => marked(archivePair(frontmatter.doc, name))))
}

export function editArchiveMarker(text, archived, key, language) {
  if (archived && isArchivedNote(text, key)) return text
  if (archived) return editProperty(text, true, key || defaultArchiveKey(language))
  const keys = key ? [key] : DEFAULT_ARCHIVE_KEYS
  return keys.filter(name => isArchivedNote(text, name)).reduce((current, name) => editProperty(current, false, name), text)
}

function editProperty(text, archived, key) {
  const markerLine = (eol) => stringify({ [key]: true }, { lineWidth: 0 }).replace(/\n/g, eol)
  const frontmatter = readFrontmatter(text)
  if (!frontmatter) {
    if (!archived) return text
    const bom = text.startsWith('\uFEFF') ? '\uFEFF' : ''
    const eol = text.includes('\r\n') ? '\r\n' : '\n'
    return `${bom}---${eol}${markerLine(eol)}---${eol}${text.slice(bom.length)}`
  }
  const { doc, yaml, eol, opening, tail } = frontmatter
  if (doc.errors.length || doc.warnings.length || (doc.contents !== null && !isMap(doc.contents))) {
    throw failure('bad-request', '无法安全编辑这张便签的 YAML 属性')
  }
  const existing = archivePair(doc, key)
  if (existing && !marked(existing)) throw failure('conflict', `属性「${key}」已有其他值，已保留原值`)
  if (archived === marked(existing)) return text
  if (existing?.value.anchor) throw failure('conflict', '归档属性带有 YAML 锚点，已保留原值')
  // Keep unrelated YAML bytes intact for ordinary block frontmatter.
  if (archived && !doc.contents?.flow) {
    const indent = doc.contents?.items[0]?.key?.range?.[0] ?? 0
    const lineStart = yaml.lastIndexOf('\n', indent - 1) + 1
    const space = /^[ \t]*/.exec(yaml.slice(lineStart, indent))[0]
    return `${opening}${yaml}${space}${markerLine(eol)}${tail}`
  }
  if (!archived && !doc.contents.flow && existing.value.range) {
    const [start] = existing.key.range
    const [, , end] = existing.value.range
    const lineStart = yaml.lastIndexOf('\n', start - 1) + 1
    if (yaml.slice(lineStart, start).trim() === '' && (end === yaml.length || yaml[end - 1] === '\n')) {
      return `${opening}${yaml.slice(0, lineStart)}${yaml.slice(end)}${tail}`
    }
  }
  if (archived) doc.set(key, true)
  else doc.delete(existing.key.value)
  return `${opening}${doc.toString({ lineWidth: 0 }).replace(/\n/g, eol)}${tail}`
}
