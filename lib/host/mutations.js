/** 归档、删除、撤回与系统回收站操作；保留独占移动和整组回滚。 */
import { assertPathWithin, atomicWrite, contentRevision, failure, isHiddenVaultPath, isInside, readNoteFile, replaceNoteFile } from '../files.js'
import { editArchiveMarker } from '../archive-marker.js'
import { openExternalUrl } from '../obsidian.js'
import { truncateNoteName } from '../filename.js'
import { LIMITS } from '../shared.js'
import { moveVaultTrashToSystem, noteAttachments, vaultTrashInfo } from '../trash.js'
import { availableTarget } from './note-content.js'
import { createArchiveMigration } from './archive-migration.js'
import { lstat, realpath, stat } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve } from 'node:path'

function createMutationEndpoints({
  assertNotePath, assertActiveWorkspace, clearImagePaths, deleteWithCli, getSettings, history, invalidateAndScan, invalidateScan,
  jobs, prepareRelocation, requireNotes, resolved, scanner,
}) {
  async function endpointArchive(payload, { deferScan = false, expectedRevision } = {}) {
    const { vault, archiveKey } = requireNotes()
    const filePath = await assertNotePath(payload?.path)
    const actual = await assertPathWithin(vault, filePath)
    if (isHiddenVaultPath(await realpath(vault), actual)) throw failure('bad-request', '便签位于隐藏目录内')
    const archived = payload?.archived !== false
    const original = await readNoteFile(actual)
    if (expectedRevision !== undefined && contentRevision(original) !== expectedRevision) throw failure('conflict', '原便签在合并期间已修改')
    const content = editArchiveMarker(original, archived, archiveKey, payload?.language)
    if (original === content) return { archived }
    if (Buffer.byteLength(content) > LIMITS.maxFileBytes) throw failure('bad-request', '便签文件过大')
    const { undoToken } = await history.run({ vault, label: 'archive', paths: [filePath] }, async () => {
      if (await readNoteFile(actual) !== original) throw failure('conflict', '文件在归档前已修改')
      await replaceNoteFile(actual, content)
    })
    if (deferScan) invalidateScan(filePath)
    else await invalidateAndScan(filePath)
    return { archived, undoToken }
  }

  /**
   * 0.18 工作空间迁移：把便签移动到仓库内的工作空间文件夹。
   * 目标必须已存在（由目录选择器或工作空间标签保证），不创建新目录；同名自动避让。
   */
  async function endpointMoveNote(payload, { deferScan = false } = {}) {
    const paths = requireNotes()
    const filePath = await assertNotePath(payload?.path)
    const targetValue = typeof payload?.targetDir === 'string' ? payload.targetDir.trim() : ''
    if (targetValue === '') throw failure('bad-request', '缺少目标文件夹')
    const targetDir = resolve(targetValue)
    if (!isInside(paths.vault, targetDir) || isHiddenVaultPath(paths.vault, targetDir)) {
      throw failure('bad-request', '只能把便签移动到仓库内的可见工作空间')
    }
    const actualTarget = await assertActiveWorkspace(paths.vault, targetDir)
    const targetInfo = await stat(actualTarget).catch(() => null)
    if (!targetInfo || !targetInfo.isDirectory()) throw failure('not-found', '工作空间文件夹不存在')
    // 用真实路径比较：macOS 的 /var → /private/var 等系统符号链接不能把同一目录误判成两个。
    if (await realpath(dirname(filePath)) === actualTarget) throw failure('bad-request', '便签已经在这个文件夹里')
    if ([...jobs.values()].some((job) => job.path === filePath && job.status === 'running')) throw failure('busy', '请等这张便签的 AI 任务完成后再移动')
    await readNoteFile(filePath)
    // 文件操作沿用配置路径（不经 realpath），与扫描/撤销 token 的路径写法保持一致。
    const candidate = await availableTarget(targetDir, basename(filePath))
    await assertPathWithin(paths.vault, candidate, { allowMissing: true })
    const relocation = await prepareRelocation(paths.vault, filePath, candidate)
    const { undoToken } = await history.run({ vault: paths.vault, label: 'move', paths: [filePath, candidate], move: relocation.engine }, () => relocation.move())
    if (deferScan) invalidateScan()
    else await invalidateAndScan()
    return { from: filePath, to: candidate, undoToken, note: deferScan ? null : scanner.summary(candidate) }
  }

  async function endpointCopyNote(payload, { deferScan = false } = {}) {
    const { vault } = requireNotes()
    const path = await assertNotePath(payload?.path)
    const stem = truncateNoteName(basename(path).replace(/\.md$/i, ''), LIMITS.noteNameBytes - 16)
    const to = await availableTarget(dirname(path), `${stem} - copy.md`)
    const bytes = await readNoteFile(path, null)
    const { undoToken } = await history.run({ vault, label: 'copy', paths: [to] }, () => atomicWrite(to, bytes, { exclusive: true }))
    if (deferScan) invalidateScan(to)
    else await invalidateAndScan(to)
    return { to, undoToken, note: deferScan ? null : scanner.summary(to) }
  }

  async function endpointDeleteNote(payload, { keepAttachments = false, expectedRevision } = {}) {
    const { vault } = requireNotes()
    const filePath = await assertNotePath(payload?.path)
    if ((await lstat(filePath)).isSymbolicLink()) throw failure('bad-request', '请在原文件位置删除便签，不能删除符号链接')
    if ([...jobs.values()].some(job => job.path === filePath && job.status === 'running')) throw failure('busy', '请等这张便签的 AI 任务完成后再删除')
    const cli = getSettings().operationEngine === 'obsidian-cli'
    const vaultReal = await realpath(vault)
    const original = cli || keepAttachments ? null : await readNoteFile(filePath)
    const attachments = cli || keepAttachments ? { images: [], shared: 0 } : await noteAttachments(vaultReal, await realpath(filePath), original)
    const paths = [filePath, ...attachments.images.map(path => join(vault, relative(vaultReal, path)))]
    const remove = cli ? (path, version, hash) => deleteWithCli(vault, path, version, hash) : null
    try {
      const { undoToken } = await history.run({ vault, label: 'delete', paths, remove, partial: error => cli && error.code === 'obsidian-delete-uncertain' ? 'deleted' : null }, async ({ removeFiles }) => {
        if (expectedRevision !== undefined && contentRevision(await readNoteFile(filePath)) !== expectedRevision) throw failure('conflict', '原便签在合并期间已修改')
        if (original !== null && await readNoteFile(filePath) !== original) throw failure('conflict', '文件在检查图片引用期间已修改')
        await removeFiles()
      })
      return { undoToken, imageCount: attachments.images.length, sharedImageCount: attachments.shared }
    } finally { clearImagePaths(); invalidateScan(filePath) }
  }

  async function endpointTrash(payload) {
    const vault = resolved().vault
    if (!vault) throw failure('not-configured', '请先选择仓库')
    const info = await vaultTrashInfo(vault)
    if (payload?.action === 'reveal') {
      if (!info.exists) throw failure('not-found', '仓库回收站为空')
      const opened = await openExternalUrl(info.path)
      if (!opened.ok) throw failure('open-failed', opened.message)
    } else if (payload?.action === 'empty') {
      if (payload.confirm !== true) throw failure('bad-request', '请先确认移至系统垃圾桶')
      return moveVaultTrashToSystem(vault)
    } else if (payload?.action !== 'info') throw failure('bad-request', '未知回收站操作')
    return info
  }

  return { endpointArchive, ...createArchiveMigration({ requireNotes, jobs, prepareRelocation, history, invalidateAndScan }), endpointMoveNote, endpointCopyNote, endpointDeleteNote, endpointTrash }
}

export { createMutationEndpoints }
