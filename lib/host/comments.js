/** 评论删除与撤回；按序号定位 callout，撤回只在文件未被再次修改时整份写回。 */
import { failure, readNoteFile, replaceNoteFile } from '../files.js'
import { removeCommentAt } from '../comments.js'

function createCommentEndpoints({ assertNotePath, getSettings, history, requireNotes, invalidateAndScan, scanner }) {
  async function endpointDeleteComment(payload) {
    const filePath = await assertNotePath(payload?.path)
    const index = Number(payload?.index)
    if (!Number.isInteger(index) || index < 0) throw failure('bad-request', '评论序号无效')
    if (typeof payload?.expectedTitle !== 'string') throw failure('bad-request', '缺少评论校验信息')
    const expectedTime = typeof payload?.expectedTime === 'string' ? payload.expectedTime : ''
    const original = await readNoteFile(filePath)
    const removed = removeCommentAt(original, index, { titleMode: getSettings().titleMode })
    if (removed === null) throw failure('conflict', '评论已变化，请刷新后再试')
    // 文件可能在抽屉打开后被外部编辑：序号对得上但内容已换人时拒绝删除。
    if (removed.comment.title !== payload.expectedTitle || (removed.comment.time || '') !== expectedTime) {
      throw failure('conflict', '评论已变化，请刷新后再试')
    }
    const { undoToken } = await history.run({ vault: requireNotes().vault, label: 'comment', paths: [filePath] }, async () => {
      if (await readNoteFile(filePath) !== original) throw failure('conflict', '文件在写入前已修改')
      await replaceNoteFile(filePath, removed.text)
    })
    await invalidateAndScan(filePath)
    return {
      note: scanner.summary(filePath),
      undoToken,
      removed: { title: removed.comment.title, label: removed.comment.label },
    }
  }

  return { endpointDeleteComment }
}

export { createCommentEndpoints }
