/** 活动便签扫描、挂载和写入共用归档目录边界。 */
import { realpath, stat } from 'node:fs/promises'
import { relative, resolve, sep } from 'node:path'
import { assertPathWithin, failure, isHiddenVaultPath, isInside } from './files.js'

/** Recheck the destination for both settings saves and migrations. A missing folder may be created on demand. */
async function resolveArchiveFolder(vault, notes, archiveDir) {
  if (!isInside(vault, archiveDir)) throw failure('bad-request', `归档目录必须在仓库内：${archiveDir}`)
  const vaultReal = await realpath(vault)
  const archiveReal = await assertPathWithin(vault, archiveDir, { allowMissing: true })
  if (archiveReal === vaultReal || isHiddenVaultPath(vaultReal, archiveReal) || isHiddenVaultPath(vault, archiveDir)) {
    throw failure('bad-request', '归档文件夹必须在仓库的可见子目录内')
  }
  if (notes) {
    const notesReal = await assertPathWithin(vault, notes)
    if (isInside(archiveDir, notes) || isInside(archiveReal, notesReal)) {
      throw failure('bad-request', '归档文件夹不能是默认工作空间或其上级')
    }
  }
  const info = await stat(archiveReal).catch((error) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  if (info && !info.isDirectory()) throw failure('bad-request', `归档路径不是文件夹：${archiveDir}`)
  return { vaultReal, archiveReal }
}

async function archiveFolderExclusion({ vaultPath, archiveMode, archiveDir, archiveFolderName = '归档' }) {
  const root = archiveDir ? resolve(archiveDir) : ''
  const actualRoot = root ? await assertPathWithin(vaultPath, root, { allowMissing: true }).catch(() => null) : null
  const keepLegacyFoldersHidden = archiveMode !== 'mapped' && Boolean(archiveFolderName)
  const realVault = keepLegacyFoldersHidden ? await realpath(vaultPath) : null
  const hasArchiveAncestor = (base, dir) => isInside(base, dir) && relative(base, dir).split(sep).includes(archiveFolderName)
  return (dir, actual = dir) => Boolean((root && isInside(root, dir)) || (actualRoot && isInside(actualRoot, actual))
    || (keepLegacyFoldersHidden && (hasArchiveAncestor(vaultPath, dir) || hasArchiveAncestor(realVault, actual))))
}

export { archiveFolderExclusion, resolveArchiveFolder }
