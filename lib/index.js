/** Cordis Host entry: compose per-plugin services and the authenticated RPC route. */
import { createFileHistory, FILE_BATCH_LIMIT } from './host/history.js'
import { failure } from './files.js'
import { createConfiguration } from './host/configuration.js'
import { createScanCoordinator } from './host/scanning.js'
import { createSessionState } from './host/session.js'
import { createVaultSetupEndpoints } from './host/vault-setup.js'
import { createVaultPaths } from './host/vault.js'
import { createNoteRelocator } from './host/relocation.js'
import { createWriteCoordinator } from './host/writes.js'
import { createImageReader } from './host/images.js'
import { createNoteSearch } from './host/note-search.js'
import { createNoteEndpoints } from './host/notes.js'
import { createMergeEndpoint } from './host/merge.js'
import { createAiEndpoints } from './host/ai-jobs.js'
import { createCommentEndpoints } from './host/comments.js'
import { createMutationEndpoints } from './host/mutations.js'
import { createStateEndpoints } from './host/state.js'
import { createFolderEndpoints } from './host/folders.js'
import { createSessionTranscriptEndpoint } from './host/session-transcript.js'
import { createDispatcher } from './host/dispatch.js'
import { debugLog } from './host/environment.js'
import { registerRpcRoute } from './host/rpc.js'

export const name = 'sticky-notes'
export const inject = ['connection', 'webServer', 'llm', 'agentDefaultModel', 'directoryPickerController']

export async function apply(ctx, config) {
  const {
    queueSettings, publicSettings, configRevision, settingsFingerprint, refreshConfig, endpointSaveSettings,
    endpointConfigFile, endpointChooseConfigFile, getSettings,
  } = await createConfiguration({ config, onSettingsChange(next, previous) {
      if (['vaultPath', 'notesDir', 'includeSubfolders', 'titleMode', 'archiveMode', 'archiveFolderName', 'archiveDir', 'archiveKey'].some((key) => previous[key] !== next[key])) resetScan()
      if (previous.vaultPath !== next.vaultPath || previous.notesDir !== next.notesDir) clearImagePaths()
    } })

  const { invalidateScan, resetScan, scanOnce, invalidateAndScan, scanner } = createScanCoordinator({ getSettings })

  const { liveJobs, runningJob, startJob, finishJob, jobsFingerprint, jobs } = createSessionState()

  const { resolved, requireNotes, assertNotePath, assertActiveWorkspace } = createVaultPaths({ getSettings })

  const { withNoteWrite, withVaultWrite } = createWriteCoordinator()
  const { prepareRelocation, deleteWithCli } = createNoteRelocator({ getSettings, invalidateScan })

  const { endpointReadImage, clearImagePaths } = createImageReader({ assertNotePath, requireNotes })

  const history = createFileHistory({ currentVault: () => resolved().vault, prepareRelocation, changed() {
    clearImagePaths()
    return invalidateAndScan()
  } })
  ctx.effect(() => () => withVaultWrite(() => history.close(), { exclusive: true }).catch(error => debugLog('无法清理历史备份', error)), 'sticky-notes: file history')

  const { endpointNote, endpointNoteFile, endpointSaveNote, endpointCreateNote, endpointToggleTask, endpointReorderTask, endpointOpenInObsidian } = createNoteEndpoints({ assertNotePath, assertActiveWorkspace, getSettings, history, invalidateAndScan, invalidateScan, prepareRelocation, requireNotes, resolved, scanOnce, scanner })

  const { endpointComment, endpointAiModels } = createAiEndpoints({ assertNotePath, ctx, finishJob, getSettings, history, requireNotes, invalidateScan, jobs, runningJob, startJob, withNoteWrite })

  const { endpointDeleteComment } = createCommentEndpoints({ assertNotePath, getSettings, history, requireNotes, invalidateAndScan, scanner })

  const { endpointArchive, endpointArchiveOverview, endpointMigrateArchived, endpointMoveNote, endpointCopyNote, endpointDeleteNote, endpointTrash } = createMutationEndpoints({
    assertNotePath, assertActiveWorkspace, clearImagePaths, deleteWithCli, getSettings, history, invalidateAndScan, invalidateScan, jobs,
    prepareRelocation, requireNotes, resolved, scanner,
  })

  async function endpointBatchNotes(payload) {
    const { action, items } = payload || {}
    const handler = { archive: endpointArchive, move: endpointMoveNote, delete: endpointDeleteNote, copy: endpointCopyNote }[action]
    if (!['archive', 'move', 'delete', 'copy'].includes(action) || !Array.isArray(items) || !items.length || items.length > FILE_BATCH_LIMIT ||
        items.some(item => typeof item?.path !== 'string') || new Set(items.map(item => item.path)).size !== items.length) {
      throw failure('bad-request', '批量操作的便签或动作无效（最多 50 张）')
    }
    return history.batch(action, async () => {
      const results = []
      for (const item of items) {
        try { results.push({ path: item.path, ok: true, value: await handler(item, { deferScan: true }) }) }
        catch (error) { results.push({ path: item.path, ok: false, error: error.message }) }
      }
      await invalidateAndScan()
      for (const item of results) if (item.value?.to) item.value.note = scanner.summary(item.value.to)
      return { results }
    })
  }

  const undoOf = label => async payload => {
    const value = await history.step({ undoToken: payload?.undoToken ?? '' }, label)
    return { ...value, note: value.restoredTo ? scanner.summary(value.restoredTo) : undefined }
  }

  const { endpointState, endpointSettings, endpointRescan } = createStateEndpoints({
    getSettings, jobsFingerprint, liveJobs, publicSettings, queueSettings, refreshConfig, resetScan,
    scanOnce, settingsFingerprint,
  })

  const { endpointListFolders, endpointCreateFolder, endpointChooseConfigDirectory, endpointPickDirectory } = createFolderEndpoints({ assertActiveWorkspace, ctx, getSettings })

  const { endpointCheckVault, endpointOpenVaultManager } = createVaultSetupEndpoints()

  const { endpointSessionTranscript } = createSessionTranscriptEndpoint({ ctx })

  const withCurrentArchiveSettings = (handler) => async (payload) => {
    await refreshConfig()
    if (payload?.expected !== undefined && payload.expected !== configRevision()) {
      throw failure('conflict', '归档设置已变化，请重新检查迁移设置')
    }
    return handler(payload)
  }

  const endpoints = {
    state: endpointState,
    settings: endpointSettings,
    note: endpointNote,
    searchNotes: createNoteSearch({ assertNotePath, scanner }),
    noteFile: endpointNoteFile,
    sessionTranscript: endpointSessionTranscript,
    saveNote: endpointSaveNote,
    createNote: endpointCreateNote,
    mergeNotes: createMergeEndpoint({ getSettings, history, assertNotePath, requireNotes, endpointCreateNote,
      endpointArchive, endpointDeleteNote, invalidateAndScan, scanner }),
    toggleTask: endpointToggleTask,
    reorderTask: endpointReorderTask,
    readImage: endpointReadImage,
    aiModels: endpointAiModels,
    comment: endpointComment,
    deleteComment: endpointDeleteComment,
    undoDeleteComment: undoOf('comment'),
    archive: endpointArchive,
    archiveOverview: withCurrentArchiveSettings(endpointArchiveOverview),
    migrateArchived: withCurrentArchiveSettings(endpointMigrateArchived),
    undoArchive: undoOf('archive'),
    moveNote: endpointMoveNote,
    undoMove: undoOf('move'),
    deleteNote: endpointDeleteNote,
    undoDelete: undoOf('delete'),
    copyNote: endpointCopyNote,
    batchNotes: endpointBatchNotes,
    fileHistory: history.step,
    openInObsidian: endpointOpenInObsidian,
    saveSettings: endpointSaveSettings,
    configFile: endpointConfigFile,
    checkVault: endpointCheckVault,
    openVaultManager: endpointOpenVaultManager,
    listFolders: endpointListFolders,
    createFolder: endpointCreateFolder,
    chooseConfigDirectory: endpointChooseConfigDirectory,
    chooseConfigFile: endpointChooseConfigFile,
    trash: endpointTrash,
    pickDirectory: endpointPickDirectory,
    rescan: endpointRescan,
  }

  const dispatch = createDispatcher({ endpoints, queueSettings, withVaultWrite })

  registerRpcRoute(ctx, dispatch)
  debugLog('通道已注册；默认工作空间：', getSettings().notesDir || '未配置')
}
