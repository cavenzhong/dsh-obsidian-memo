/** 读取完整便签和模型原文，以及共享文件/目录辅助函数。 */
import { contentRevision, failure, readNoteFile } from '../files.js'
import { commentGroupsFrom } from '../comments.js'
import { clip, commentKindsFrom, getBody, parseNote, splitFrontmatter } from '../notes.js'
import { LIMITS } from '../shared.js'
import { DEFAULT_TITLE_MODE, deriveTitle, normalizeTitleMode } from '../title.js'
import { mkdir, stat } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'

async function fileExists(filePath) {
  try {
    await stat(filePath)
    return true
  } catch {
    return false
  }
}

async function ensureDir(dirPath) {
  const info = await stat(dirPath).catch(() => null)
  if (info !== null && !info.isDirectory()) throw failure('fs-failed', `不是文件夹：${dirPath}`)
  if (info === null) await mkdir(dirPath, { recursive: true })
}

async function readFullNote(filePath, titleMode = DEFAULT_TITLE_MODE) {
  const mode = normalizeTitleMode(titleMode)
  const text = await readNoteFile(filePath)
  // 为让 commentKinds 覆盖「全部评论」解析到 scanComments；对外 comments 仍只给 fullComments 条。
  const parsed = parseNote(text, { maxComments: LIMITS.scanComments, maxBlocks: LIMITS.blocks, titleMode: mode })
  const name = basename(filePath, '.md')
  const bodyLineOffset = splitFrontmatter(text).body.length - getBody(text).length
  return {
    path: filePath,
    title: mode === 'filename' ? name : (clip(parsed.title, LIMITS.titleChars) || name),
    body: getBody(text),
    ...(bodyLineOffset > 0 ? { bodyLineOffset } : {}),
    contentRevision: contentRevision(text),
    blocks: parsed.blocks,
    comments: parsed.comments.slice(0, LIMITS.fullComments),
    commentCount: parsed.comments.length,
    commentGroups: commentGroupsFrom(parsed.comments),
    commentKinds: commentKindsFrom(parsed.comments),
  }
}

function modelSourceFromText(filePath, text, titleMode = DEFAULT_TITLE_MODE) {
  const mode = normalizeTitleMode(titleMode)
  const name = basename(filePath, extname(filePath))
  const body = getBody(text)
  return { title: mode === 'filename' ? name : (clip(deriveTitle(body, mode), LIMITS.titleChars) || name), body }
}

async function readModelSource(filePath, titleMode) {
  return modelSourceFromText(filePath, await readNoteFile(filePath), titleMode)
}

export { fileExists, ensureDir, readFullNote, readModelSource, modelSourceFromText }

/** 目标目录里的独占文件名：同名时依次追加 (2)、(3)…，不覆盖已有文件。 */
export async function availableTarget(targetDir, sourceName) {
  const candidate = join(targetDir, sourceName)
  if (!(await fileExists(candidate))) return candidate
  const stem = sourceName.replace(/\.md$/i, '')
  for (let index = 2; index < 100; index += 1) {
    const next = join(targetDir, `${stem} (${index}).md`)
    if (!(await fileExists(next))) return next
  }
  throw failure('exists', '目标目录里同名文件太多')
}
