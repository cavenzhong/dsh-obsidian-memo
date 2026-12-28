/** Keep the new note and its source cleanup together in file history. */
import { realpath } from 'node:fs/promises'
import { assertPathWithin, contentRevision, failure, isHiddenVaultPath, readNoteFile } from '../files.js'
import { LIMITS } from '../shared.js'
import { debugLog } from './environment.js'
import { modelSourceFromText } from './note-content.js'

function listEntry({ title, body }, untitled) {
  const heading = title.replace(/\s+/g, ' ').trim().replace(/[\\`*_{}\[\]<>#+.!~|&$^-]/g, '\\$&') || untitled
  const text = body.replace(/\r\n?/g, '\n').replace(/\n$/, '')
  const quote = text && text.split('\n').map(line => line ? '  > ' + line : '  >').join('\n')
  return '- ' + heading + (quote ? '\n\n' + quote : '')
}

export function createMergeEndpoint({ getSettings, history, assertNotePath, requireNotes, endpointCreateNote,
  endpointArchive, endpointDeleteNote, invalidateAndScan, scanner }) {
  return async function endpointMergeNotes(payload) {
    if (!Array.isArray(payload?.paths) || payload.paths.length < 2) throw failure('bad-request', '至少选择两张便签才能合并')
    const { vault } = requireNotes()
    const vaultReal = await realpath(vault)
    const { titleMode, mergeSourceAction } = getSettings()
    const untitled = payload.untitled === 'Untitled note' ? 'Untitled note' : '无标题便签'
    const actualPaths = new Set(), sources = [], entries = []
    let bytes = 0
    for (const input of payload.paths) {
      const path = await assertNotePath(input)
      const actual = await assertPathWithin(vault, path)
      if (actualPaths.has(actual) || isHiddenVaultPath(vaultReal, actual)) {
        throw failure('bad-request', '合并的原便签必须不同且位于可见目录')
      }
      actualPaths.add(actual)
      const text = await readNoteFile(actual)
      const entry = listEntry(modelSourceFromText(path, text, titleMode), untitled)
      bytes += Buffer.byteLength(entry) + 2
      if (bytes > LIMITS.maxFileBytes) throw failure('too-large', '合并后的便签正文过大')
      sources.push({ path, expectedRevision: contentRevision(text) })
      entries.push(entry)
    }

    const result = await history.batch('merge', async () => {
      const { path } = await endpointCreateNote({ title: payload.title, targetDir: payload.targetDir, body: entries.join('\n\n') }, { deferScan: true })
      const sourceFailures = []
      for (const { path: source, expectedRevision } of sources) {
        try {
          if (mergeSourceAction === 'delete') await endpointDeleteNote({ path: source }, { keepAttachments: true, expectedRevision })
          else await endpointArchive({ path: source, archived: true, language: payload.language }, { deferScan: true, expectedRevision })
        } catch (error) { sourceFailures.push({ path: source, message: error.message }) }
      }
      return { path, sourceFailures }
    })
    await invalidateAndScan().catch(error => debugLog('合并后刷新失败：', error.message))
    return { ...result, note: scanner.summary(result.path) }
  }
}
