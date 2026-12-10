/** Plan and apply explicit migration of existing archived notes. */
import { resolveArchiveFolder } from '../archive-folders.js'
import { isArchivedNote } from '../archive-marker.js'
import { assertPathWithin, contentRevision, failure, isHiddenVaultPath, isInside, readNoteFile } from '../files.js'
import { archiveMigrationSources } from '../scan.js'
import { LIMITS } from '../shared.js'
import { lstat } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'
import { availableTarget, ensureDir } from './note-content.js'

export function createArchiveMigration({ requireNotes, jobs, prepareRelocation, history, invalidateAndScan }) {
  async function migrationSettings() {
    const { vault, notes, archiveDir, archiveLayout, archiveKey, archiveMoveEnabled } = requireNotes()
    if (!archiveMoveEnabled) throw failure('bad-request', '请在设置中启用进阶归档迁移')
    if (!archiveDir) throw failure('bad-request', '请先在设置中保存库内的归档文件夹')
    const { vaultReal, archiveReal } = await resolveArchiveFolder(vault, notes, archiveDir)
    return { vault, vaultReal, archiveDir, archiveReal, archiveLayout, archiveKey }
  }

  async function markedSources({ vault, vaultReal, archiveDir, archiveReal, archiveKey }) {
    const sources = await archiveMigrationSources(vault, (directory, actual) =>
      isInside(archiveDir, directory) || isInside(archiveReal, actual))
    const files = []
    for (let index = 0; index < sources.length; index += 16) {
      const batch = await Promise.all(sources.slice(index, index + 16).map(async (path) => {
        try {
          const source = await assertPathWithin(vault, path)
          if (isHiddenVaultPath(vaultReal, source) || isInside(archiveReal, source)) return null
          const info = await lstat(path)
          if (!info.isFile() || info.size > LIMITS.maxFileBytes) return null
          return isArchivedNote(await readNoteFile(path), archiveKey) ? path : null
        } catch { return null }
      }))
      files.push(...batch.filter(Boolean))
    }
    return files
  }

  async function endpointArchiveOverview() {
    const settings = await migrationSettings()
    const files = await markedSources(settings)
    return { count: files.length, plan: contentRevision(JSON.stringify(files)) }
  }

  async function endpointMigrateArchived(payload) {
    if (payload?.confirm !== true) throw failure('bad-request', '请先确认迁移已归档便签')
    const settings = await migrationSettings()
    const { vault, vaultReal, archiveDir, archiveReal, archiveLayout, archiveKey } = settings
    const files = await markedSources(settings)
    if (payload.plan !== undefined && payload.plan !== contentRevision(JSON.stringify(files))) {
      throw failure('conflict', '可迁移便签已变化，请刷新数量后重新确认')
    }
    const result = { moved: 0, failures: [] }
    await history.batch('move', async () => {
      for (const filePath of files) {
        try {
          const source = await assertPathWithin(vault, filePath)
          if (isHiddenVaultPath(vaultReal, source) || isInside(archiveReal, source) || !(await lstat(filePath)).isFile()) {
            throw failure('conflict', '便签路径在迁移前已变化')
          }
          const original = await readNoteFile(filePath)
          if (!isArchivedNote(original, archiveKey)) throw failure('conflict', '归档状态在迁移前已变化')
          if ([...jobs.values()].some((job) => job.path === filePath && job.status === 'running')) {
            throw failure('busy', '请等这张便签的 AI 任务完成后再移动')
          }
          const targetDir = archiveLayout === 'flat' ? archiveDir : join(archiveDir, relative(vault, dirname(filePath)))
          const target = await assertPathWithin(vault, targetDir, { allowMissing: true })
          if (!isInside(archiveReal, target) || isHiddenVaultPath(vaultReal, target)) throw failure('bad-request', '归档目标超出归档文件夹')
          await ensureDir(targetDir)
          await assertPathWithin(archiveDir, targetDir)
          const candidate = await availableTarget(targetDir, basename(filePath))
          const relocation = await prepareRelocation(vault, filePath, candidate)
          if (await assertPathWithin(vault, filePath) !== source || await assertPathWithin(vault, targetDir) !== target
              || await readNoteFile(filePath) !== original) throw failure('conflict', '便签在迁移前已变化')
          await history.run({ vault, label: 'move', paths: [filePath, candidate], move: relocation.engine }, () => relocation.move({ expectedContent: original }))
          result.moved++
        } catch (error) {
          result.failures.push({ path: relative(vault, filePath), message: error.message })
        }
      }
    })
    await invalidateAndScan()
    return result
  }

  return { endpointArchiveOverview, endpointMigrateArchived }
}
