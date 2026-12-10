/** Private snapshots and guarded writes for the five-step file history. */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { copyFile, lstat, readdir, readFile, realpath, unlink, utimes } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { atomicWrite, assertPathWithin, failure, isHiddenVaultPath } from '../files.js'

export const missing = error => { if (error.code === 'ENOENT') return null; throw error }

export async function fileState(root, path, exactName = false) {
  const actual = await assertPathWithin(root, path, { allowMissing: true })
  if (isHiddenVaultPath(await realpath(root), actual) || isHiddenVaultPath(root, path)) throw failure('bad-request', '历史记录不支持隐藏路径')
  if (exactName) {
    const names = await readdir(dirname(path)).catch(missing)
    if (!names?.some(name => name.normalize('NFC') === basename(path).normalize('NFC'))) return null
  }
  const file = await lstat(path, { bigint: true }).catch(missing)
  if (!file) return null
  if (!file.isFile()) throw failure('bad-request', '历史记录只支持普通文件')
  return { version: `${file.dev}:${file.ino}:${file.birthtimeNs}:${file.ctimeNs}:${file.mtimeNs}:${file.size}`,
    mode: Number(file.mode & 0o777n), birthtimeMs: Number(file.birthtimeNs) / 1e6,
    mtime: Number(file.mtimeNs) / 1e9 }
}

export async function hashFile(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

export async function snapshot(root, path, backup, exactName) {
  const state = await fileState(root, path, exactName)
  if (!state) return null
  await copyFile(path, backup)
  if ((await fileState(root, path, exactName))?.version !== state.version) throw failure('conflict', '文件在备份时已变化')
  return { ...state, backup, hash: await hashFile(backup) }
}

export async function verify(root, path, expected, version, exactName) {
  const current = await fileState(root, path, exactName)
  if (!expected) {
    if (current) throw failure('exists', `原路径已被占用：${basename(path)}`)
  } else if (!current || (version && version !== current.version) || await hashFile(path) !== expected.hash) {
    throw failure('conflict', `文件已在外部修改：${basename(path)}`)
  }
}

export async function restoreFile(root, path, state, exists) {
  await assertPathWithin(root, dirname(path)) // Never recreate an externally removed parent directory.
  if (state) {
    const bytes = await readFile(state.backup)
    await atomicWrite(path, bytes, { mode: state.mode, birthtimeMs: state.birthtimeMs, exclusive: !exists })
    await utimes(path, state.mtime, state.mtime)
  } else {
    await unlink(path)
  }
}

export async function snapshotSide(root, paths, dir, side, exactName) {
  const values = []
  for (const [index, path] of paths.entries()) values.push(await snapshot(root, path, join(dir, `${side}-${index}`), exactName))
  return values
}
