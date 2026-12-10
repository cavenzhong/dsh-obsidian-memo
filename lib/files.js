/** 文件边界与写入原语；所有 Host 入口共用同一套真实路径规则。 */
import { createHash, randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, link, lstat, open, readFile, realpath, rename, stat, unlink } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { LIMITS } from './shared.js'

export function failure(code, message, cause) {
  return Object.assign(new Error(message), { code, ...(cause === undefined ? {} : { cause }) })
}

export function isInside(root, target) {
  const rel = relative(root, target)
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
}

/** 是否落在仓库内的隐藏路径（Obsidian 不索引以 . 开头的目录/文件，如 .obsidian / .trash）。 */
export function isHiddenVaultPath(root, target) {
  const rel = relative(resolve(root), resolve(target))
  if (rel === '' || isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`)) return false
  return rel.split(sep).some((segment) => segment.startsWith('.'))
}

/** 新建路径按最近的已有父目录解析；悬空符号链接不能当作尚未创建的目录。 */
async function realLocation(target, allowMissing) {
  try {
    return await realpath(target)
  } catch (error) {
    if (!allowMissing || error.code !== 'ENOENT') throw error
    const entry = await lstat(target).catch((cause) => {
      if (cause.code !== 'ENOENT') throw cause
      return null
    })
    if (entry !== null) {
      // 路径可能在 realpath 返回 ENOENT 后刚被另一次写入创建。重新解析，保留真实边界校验。
      try { return await realpath(target) } catch (cause) {
        if (entry.isSymbolicLink() && cause.code === 'ENOENT') throw failure('bad-request', `路径无法解析：${target}`)
        throw cause
      }
    }
    const parent = dirname(target)
    if (parent === target) throw error
    return join(await realLocation(parent, true), basename(target))
  }
}

/** 同时限制用户路径与真实位置，返回真实位置供读取/扩展名检查使用。 */
export async function assertPathWithin(root, target, { allowMissing = false } = {}) {
  const absolute = resolve(target)
  if (!isInside(resolve(root), absolute)) throw failure('bad-request', `路径必须在配置目录内：${target}`)
  let rootReal, targetReal
  try {
    ;[rootReal, targetReal] = await Promise.all([realpath(root), realLocation(absolute, allowMissing)])
  } catch (error) {
    if (error.code === 'bad-request') throw error
    throw failure('not-found', `路径不存在或无法读取：${target}`, error)
  }
  if (!isInside(rootReal, targetReal)) throw failure('bad-request', `路径符号链接指向了配置目录之外：${target}`)
  return targetReal
}

export function contentRevision(text) {
  return createHash('sha256').update(text).digest('hex')
}

export async function readNoteFile(filePath, encoding = 'utf8') {
  const info = await stat(filePath)
  if (!info.isFile()) throw failure('not-found', '便签不是文件')
  if (info.size > LIMITS.maxFileBytes) throw failure('bad-request', '便签文件过大')
  return readFile(filePath, encoding)
}

/** 独占发布并移走源文件；不支持硬链接时使用独占复制，目标存在则绝不覆盖。 */
export async function moveFileExclusive(from, to) {
  try { await link(from, to) } catch (error) {
    if (!['EXDEV', 'EPERM', 'EACCES', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'].includes(error.code)) throw error
    await copyFile(from, to, constants.COPYFILE_EXCL)
  }
  try { await unlink(from) } catch (error) {
    await unlink(to)
    throw error
  }
}

/** 更新已有 Markdown；macOS 本地文件保留创建时间，仍走原子替换。 */
export async function replaceNoteFile(filePath, content) {
  const birthtimeMs = process.platform === 'darwin' ? (await stat(filePath)).birthtimeMs : 0
  await atomicWrite(filePath, content, { birthtimeMs })
}

/** 原子发布完整文件；覆盖策略由调用方在写入前决定。 */
export async function atomicWrite(filePath, content, { mode, birthtimeMs = 0, exclusive = false } = {}) {
  const tmp = `${filePath}.${randomUUID()}.tmp`
  const file = await open(tmp, 'wx', mode)
  try {
    try {
      await file.writeFile(content, 'utf8')
      if (birthtimeMs > 0) {
        // macOS 会把创建时间下调到更早的 mtime；再设回新 mtime 不会抬高创建时间。
        const { atimeMs, mtimeMs } = await file.stat()
        // futimes 取整到微秒；取该微秒的中点，避免浮点误差把时间截到上一微秒。
        const created = (Math.floor(birthtimeMs * 1000) + 0.5) / 1e6
        await file.utimes(atimeMs / 1000, created)
        await file.utimes(atimeMs / 1000, mtimeMs / 1000)
      }
    } finally {
      await file.close()
    }
    if (exclusive) await moveFileExclusive(tmp, filePath)
    else await rename(tmp, filePath)
  } finally {
    await unlink(tmp).catch((error) => { if (error.code !== 'ENOENT') throw error })
  }
}
