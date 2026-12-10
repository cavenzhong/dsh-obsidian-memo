/** 评论与开档任务实现；复用实例任务表、默认模型和逐文件写锁。 */
import { buildCommentRequest, generateText, modelCatalog } from '../ai.js'
import { normalizeModelSelection } from '../../src/shared/ai-model.js'
import { failure, readNoteFile, replaceNoteFile } from '../files.js'
import { appendComment } from '../notes.js'
import { localStamp } from '../shared.js'
import { readModelSource } from './note-content.js'

function createAiEndpoints({
  assertNotePath, ctx, finishJob, getSettings, history, requireNotes, invalidateScan, jobs,
  runningJob, startJob, withNoteWrite,
}) {
  async function runCommentJob(job, emoji, language) {
    try {
      const note = await readModelSource(job.path, getSettings().titleMode)
      const generated = await generateText(ctx, buildCommentRequest(note, emoji, normalizeModelSelection(job.model), language))
      await withNoteWrite(job.path, async () => {
        await assertNotePath(job.path)
        const original = await readNoteFile(job.path)
        const next = appendComment(original, {
          type: emoji.callout,
          title: `${emoji.emoji} ${emoji.label} · ${localStamp()}`,
          text: generated.text,
        })
        await history.run({ vault: requireNotes().vault, label: 'edit', paths: [job.path] }, async () => {
          if (await readNoteFile(job.path) !== original) throw failure('conflict', '文件在写入前已修改')
          await replaceNoteFile(job.path, next)
        })
        invalidateScan(job.path)
      }, { exclusive: true })
      // 撞上 token 上限但有正文：内容已写入，Client 用 job.truncated 提示「可能被截断」。
      if (generated.truncated) job.truncated = true
      finishJob(job)
    } catch (error) {
      finishJob(job, error)
    }
  }

  async function endpointComment(payload) {
    const filePath = await assertNotePath(payload?.path)
    const emojiId = typeof payload?.emojiId === 'string' ? payload.emojiId : ''
    const emoji = getSettings().emojis.find((item) => item.id === emojiId)
    if (!emoji) throw failure('bad-request', '找不到这个 emoji 的配置')
    await readNoteFile(filePath)
    const running = runningJob('comment', filePath, emojiId)
    if (running !== undefined) return { jobId: running.id }
    const runningCount = [...jobs.values()].filter((job) => job.status === 'running').length
    if (runningCount >= 4) throw failure('busy', '同时运行的 AI 任务太多了，稍等一下')
    const requestedModel = payload.model === undefined || payload.model === null
      ? null : normalizeModelSelection(payload.model)
    if (payload.model !== undefined && payload.model !== null && requestedModel === null) {
      throw failure('bad-request', '模型参数无效')
    }
    const model = requestedModel || normalizeModelSelection(getSettings().aiModel)
    const job = startJob('comment', filePath, { emojiId, ...(model ? { model } : {}) })
    void runCommentJob(job, emoji, payload?.language)
    return { jobId: job.id }
  }

  async function endpointAiModels() {
    return modelCatalog(ctx)
  }

  return { endpointComment, endpointAiModels }
}
export { createAiEndpoints }
