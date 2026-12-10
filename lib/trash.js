/** 已有库内 .trash 管理与便签图片引用检查；不依赖系统垃圾桶权限，不自动清空。 */
import { execFile } from 'node:child_process'
import { lstat, readFile, readdir } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { assertPathWithin, failure, isHiddenVaultPath, isInside } from './files.js'

let systemTrashOverride = null
export function setSystemTrashForTests(fn) { systemTrashOverride = fn }

export function systemTrashCommand(path, platform = process.platform) {
  if (platform === 'darwin') return { command: '/usr/bin/osascript', args: ['-l', 'JavaScript', '-e',
    "ObjC.import('Foundation'); function run(argv) { const error = Ref(); if (!$.NSFileManager.defaultManager.trashItemAtURLResultingItemURLError($.NSURL.fileURLWithPath(argv[0]), null, error)) throw Error(ObjC.unwrap(error[0].localizedDescription)); }", '--', path] }
  if (platform === 'win32') {
    const encodedPath = Buffer.from(path, 'utf8').toString('base64')
    const script = `Add-Type -AssemblyName Microsoft.VisualBasic; $target=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encodedPath}')); [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($target, [Microsoft.VisualBasic.FileIO.UIOption]::OnlyErrorDialogs, [Microsoft.VisualBasic.FileIO.RecycleOption]::SendToRecycleBin, [Microsoft.VisualBasic.FileIO.UICancelOption]::ThrowException)`
    return { command: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')] }
  }
  return { command: 'gio', args: ['trash', '--', path] }
}

export async function vaultTrashInfo(vault) {
  const path = await assertTrashRoot(vault, true)
  const items = await readdir(path).catch((error) => { if (error.code === 'ENOENT') return null; throw error })
  return { path, exists: items !== null, count: items?.length || 0 }
}

/** 整个仓库回收站交给系统回收 API，不用 unlink/rm 模拟清空，也不碰系统原有垃圾。 */
export async function moveVaultTrashToSystem(vault) {
  const info = await vaultTrashInfo(vault)
  if (!info.count) return { moved: 0 }
  try {
    if (systemTrashOverride) await systemTrashOverride(info.path)
    else {
      const { command, args } = systemTrashCommand(info.path)
      await new Promise((resolve, reject) => execFile(command, args, { timeout: 60000, windowsHide: true }, (error) => error ? reject(error) : resolve()))
    }
  } catch (error) { throw failure('trash-failed', `移至系统垃圾桶失败，仓库回收文件仍保留在 ${info.path}：${error.message}`, error) }
  return { moved: info.count }
}

const IMAGE_EXT = /\.(?:png|jpe?g|gif|webp|svg|avif|bmp|heic|tiff?)$/i
/** 包含评论与 frontmatter 内的图片；代码块内的图片示例不作为附件。 */
export function imageSources(text) {
  const source = String(text).replace(/^\s*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\s*\1[^\n]*$/gm, '').replace(/`[^`\n]*`/g, '')
  const images = []
  const pattern = /!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]|!\[[^\]]*\]\(\s*(<[^>]+>|(?:\\.|[^()\s]|\([^()]*\))+)(?:\s+["'][^"']*["'])?\s*\)/g
  for (const match of source.matchAll(pattern)) {
    let path = (match[1] || match[2]).replace(/^<|>$/g, '').trim()
    try { path = decodeURIComponent(path) } catch { continue }
    path = path.replace(/\\([ ()])/g, '$1')
    if (path.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(path) || !IMAGE_EXT.test(path)) continue
    images.push({ source: path, wiki: Boolean(match[1]) })
  }
  return images
}

/** 全库索引用于裸附件名解析与共享图片保护；超限中止删除，避免遗漏引用。 */
export async function collectNoteFiles(vault) {
  const files = [], notes = []
  let count = 0
  async function walk(dir) {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      if (++count > 100000) throw failure('bad-request', '仓库过大，无法安全确认图片引用')
      if (item.name.startsWith('.') || item.name === 'node_modules' || item.isSymbolicLink()) continue
      const path = join(dir, item.name)
      if (item.isDirectory()) await walk(path)
      else if (item.isFile()) { files.push(path); if (extname(path).toLowerCase() === '.md') notes.push(path) }
    }
  }
  await walk(vault)
  return { files, notes }
}

export async function resolveImage(vault, note, image, files) {
  const candidates = [resolve(dirname(note), image.source), resolve(vault, image.source)]
  if (image.wiki && !image.source.includes('/')) candidates.push(...files.filter((path) => basename(path) === image.source))
  for (const path of [...new Set(candidates)]) {
    if (!isInside(vault, path) || isHiddenVaultPath(vault, path)) continue
    const info = await lstat(path).catch((error) => { if (error.code !== 'ENOENT') throw error; return null })
    if (!info?.isFile() || info.isSymbolicLink()) continue
    const actual = await assertPathWithin(vault, path)
    // 同名裸附件无法唯一定位时保留，不删除猜测的文件。
    if (image.wiki && !image.source.includes('/') && files.filter((file) => basename(file) === image.source).length > 1) return null
    return actual
  }
  return null
}

export async function noteAttachments(vault, note, text) {
  const sources = imageSources(text)
  // 纯文字便签没有待回收图片，不必扫描全库和解析其他笔记。
  if (!sources.length) return { images: [], shared: 0 }
  const index = await collectNoteFiles(vault), images = new Set()
  for (const image of sources) {
    const path = await resolveImage(vault, note, image, index.files)
    if (path) images.add(path)
  }
  const shared = new Set()
  if (images.size) for (const other of index.notes) {
    if (other === note) continue
    const content = await readFile(other, 'utf8')
    // 普通链接和嵌入都算引用；共享附件仍留在仓库中。
    for (const image of imageSources(content.replace(/(?<!!)\[\[/g, '![[').replace(/(?<!!)\[([^\]]*)\]\(/g, '![$1]('))) {
      const path = await resolveImage(vault, other, image, index.files)
      if (images.has(path)) shared.add(path)
    }
  }
  return { images: [...images].filter((path) => !shared.has(path)), shared: shared.size }
}

/** 回收入口只使用库内真实的 .trash 目录；不接受指向其他位置的链接。 */
async function assertTrashRoot(vault, allowMissing = false) {
  const root = join(vault, '.trash')
  await assertPathWithin(vault, root, { allowMissing })
  const info = await lstat(root).catch((error) => { if (error.code !== 'ENOENT') throw error; return null })
  if (info && (!info.isDirectory() || info.isSymbolicLink())) throw failure('bad-request', '仓库 .trash 必须是真实文件夹，不能是符号链接')
  return root
}
