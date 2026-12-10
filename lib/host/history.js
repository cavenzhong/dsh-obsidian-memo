/** Five chronological file actions, shared by shortcut replay and contextual Undo buttons. */
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { failure } from '../files.js'
import { debugLog } from './environment.js'
import { fileState, hashFile, restoreFile, snapshotSide, verify } from './history-files.js'

export const FILE_HISTORY_LIMIT = 5
export const FILE_BATCH_LIMIT = 50

// Callers run all mutations and replay inside the same exclusive vault write barrier.
export function createFileHistory({ currentVault, prepareRelocation, changed, backupRoot = tmpdir() }) {
  const undo = [], redo = [], versions = new Map()
  const recoveryDirs = new Set()
  let group = null
  let base = null
  let closed = false
  async function discard(entries) {
    for (const entry of entries) for (const change of entry.changes) {
      await rm(change.dir, { recursive: true, force: true }).catch(error => debugLog('无法清理便签备份', error))
    }
  }
  async function push(entry) {
    undo.push(entry)
    await discard([...undo.splice(0, Math.max(0, undo.length - FILE_HISTORY_LIMIT)), ...redo.splice(0)])
    const retained = new Set([...undo, ...redo].flatMap(item => item.changes.flatMap(change => change.paths)))
    for (const path of versions.keys()) if (!retained.has(path)) versions.delete(path)
  }
  async function remember(change) {
    for (const path of change.paths) versions.set(path, (await fileState(change.root, path, change.caseOnly))?.version)
  }
  async function run({ vault, label, paths = [], created, move, caseOnly = false, remove, partial, rewriteOnMove = false }, action) {
    if (closed) throw failure('not-found', '便签历史已关闭')
    const root = vault
    const vaultReal = await realpath(vault)
    base ||= await mkdtemp(join(backupRoot, '.dsh-memo-history-'))
    const dir = await mkdtemp(join(base, 'step-'))
    const token = group?.token || randomUUID()
    let before = [], committed = false, mutated = false
    try {
      before = await snapshotSide(root, paths, dir, 'before', caseOnly)
      for (const [index, path] of paths.entries()) await verify(root, path, before[index], before[index]?.version, caseOnly)
      let value, error
      try {
        value = await action({ removeFiles: () => apply({ root, paths, before, after: paths.map(() => null), remove }, true, true) })
        mutated = true
      } catch (cause) {
        const recovery = partial?.(cause)
        if (!recovery) throw cause
        // Never capture a target that an external writer may have created during a failed rename.
        paths = paths.slice(0, 1)
        before = before.slice(0, 1)
        const state = await fileState(root, paths[0], caseOnly)
        if (recovery === 'deleted' ? state : !state || await hashFile(paths[0]) !== recovery) throw cause
        mutated = true
        move = null
        error = cause
      }
      if (created && !error) {
        paths = created(value)
        before = paths.map(() => null)
      }
      const after = await snapshotSide(root, paths, dir, 'after', caseOnly)
      if (paths.some((_, i) => before[i]?.hash !== after[i]?.hash)) {
        const relocated = move && !after[0] && after[1] && before[0] && !before[1]
        const change = { root, vaultReal, paths, dir, before, after, move: relocated ? move : null, caseOnly, remove, rewriteOnMove }
        for (const [index, path] of paths.entries()) versions.set(path, after[index]?.version)
        if (group) group.changes.push(change)
        else await push({ token, label, changes: [change] })
        committed = true
      }
      if (error) throw error
      return { value, undoToken: committed ? token : undefined }
    } catch (error) {
      // A write can succeed before its after-snapshot fails (or a rollback can fail).
      // Never delete the only before-snapshot just because we could not record the step.
      if (!committed && before.some(Boolean) && (mutated || error.code === 'history-rollback-failed')) {
        recoveryDirs.add(dir)
        const manifest = paths.flatMap((path, i) => before[i] ? [{ path, backup: `before-${i}` }] : [])
        await writeFile(join(dir, 'restore.json'), JSON.stringify(manifest, null, 2), { mode: 0o600 }).catch(() => {})
        throw failure(error.code === 'history-rollback-failed' ? error.code : 'history-incomplete',
          `${error.message} 私有恢复备份保留在 ${dir}。`, error)
      }
      throw error
    } finally {
      if (!committed && !recoveryDirs.has(dir)) await discard([{ changes: [{ dir }] }])
    }
  }

  async function batch(label, action) {
    group = { token: randomUUID(), label, changes: [] }
    try { return await action() }
    finally {
      const entry = group
      group = null
      if (entry.changes.length) await push(entry)
    }
  }

  async function apply(change, forward, initial = false) {
    const { root, paths, move, caseOnly, remove, before, after, rewriteOnMove } = change
    const [from, to] = forward ? [before, after] : [after, before]
    if (move) {
      const [a, b] = forward ? [0, 1] : [1, 0]
      let engine
      try { engine = await prepareRelocation(root, paths[a], paths[b], { engine: move, caseOnlyRename: caseOnly }) }
      catch (error) {
        if (error.code !== 'obsidian-cli-unavailable') throw error
        throw failure('obsidian-undo-unavailable', `${error.cliReason} 此操作必须使用原来的 Obsidian CLI。`, error)
      }
      await verify(root, paths[a], from[a], versions.get(paths[a]), caseOnly)
      await verify(root, paths[b], null, undefined, caseOnly)
      await engine.move({ expectedContent: (await readFile(from[a].backup)).toString('utf8') })
      try {
        // A rename and edit is one step. A pure move preserves Obsidian's own link updates.
        if (rewriteOnMove && await hashFile(paths[b]) !== to[b].hash) {
          await restoreFile(root, paths[b], to[b], true)
        }
      } catch (error) {
        const reverse = await prepareRelocation(root, paths[b], paths[a], { engine: move, caseOnlyRename: caseOnly })
        await reverse.move()
        throw error
      }
      return
    }
    const done = []
    try {
      for (const [i, path] of paths.entries()) {
        if (from[i]?.hash === to[i]?.hash) continue
        await verify(root, path, from[i], initial ? from[i]?.version : versions.get(path), caseOnly)
        if (!to[i] && remove) {
          try { await remove(path, initial ? from[i].version : versions.get(path), from[i].hash) }
          catch (error) {
            // A failed redo may still have removed the note. Roll back this replay;
            // the first deletion instead records the now-missing note as undoable.
            if (!initial && error.code === 'obsidian-delete-uncertain' && !await fileState(root, path, caseOnly)) done.push(i)
            throw error
          }
        } else await restoreFile(root, path, to[i], Boolean(from[i]))
        done.push(i)
      }
    } catch (error) {
      const rollbackErrors = []
      for (const i of done.reverse()) {
        const path = paths[i]
        try {
          await verify(root, path, to[i], undefined, caseOnly)
          await restoreFile(root, path, from[i], Boolean(to[i]))
          if (versions.has(path) && (!initial || versions.get(path) === from[i]?.version)) {
            versions.set(path, (await fileState(root, path, caseOnly))?.version)
          }
        } catch (cause) { rollbackErrors.push(cause) }
      }
      if (rollbackErrors.length) throw failure('history-rollback-failed', '部分文件未能回滚，已保留历史备份', new AggregateError([error, ...rollbackErrors]))
      throw error
    }
  }

  async function step(payload = {}, label) {
    const forward = payload.redo === true
    const [from, to] = forward ? [redo, undo] : [undo, redo]
    const entry = from.at(-1)
    if (payload.undoToken !== undefined && (typeof payload.undoToken !== 'string' || payload.undoToken !== entry?.token || (label && label !== entry?.label))) {
      throw failure('not-found', '这一步不是最近的便签操作，或已被替换')
    }
    if (!entry) return { label: null }
    const vault = currentVault()
    if (!vault || await realpath(vault) !== entry.changes[0].vaultReal || await realpath(entry.changes[0].root) !== entry.changes[0].vaultReal) throw failure('conflict', '仓库已更改，无法在当前仓库重放便签历史')
    const changes = forward ? entry.changes : [...entry.changes].reverse()
    const checked = new Set()
    for (const change of changes) {
      const expected = forward ? change.before : change.after
      for (const [i, path] of change.paths.entries()) {
        if (checked.has(path)) continue
        checked.add(path)
        await verify(change.root, path, expected[i], versions.get(path), change.caseOnly)
      }
    }
    const done = []
    try {
      for (const change of changes) { await apply(change, forward); done.push(change); await remember(change) }
    } catch (error) {
      try { for (const change of done.reverse()) { await apply(change, !forward); await remember(change) } }
      finally { await changed() }
      throw error
    }
    from.pop(); to.push(entry)
    await changed()
    const first = changes[0], target = forward ? first.after : first.before
    return { label: entry.label, restoredTo: first.paths[target.findIndex(Boolean)], paths: changes.flatMap(change => change.paths) }
  }

  async function close() {
    closed = true
    if (!base) return
    if (recoveryDirs.size) await discard([...undo, ...redo])
    else await rm(base, { recursive: true, force: true })
  }
  return { run, batch, step, close }
}
