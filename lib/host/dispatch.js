/** endpoint 分发、错误信封与写入/配置/删除操作的串行化规则。 */

function createDispatcher({ endpoints, queueSettings, withVaultWrite = (action) => action() }) {
  const fileWrites = new Set(['createNote', 'saveNote', 'toggleTask', 'reorderTask', 'archive', 'moveNote', 'copyNote', 'deleteNote',
    'deleteComment', 'undoArchive', 'undoMove', 'undoDelete', 'undoDeleteComment', 'fileHistory', 'batchNotes', 'trash', 'migrateArchived'])

  async function dispatch(endpoint, payload) {
    // DSH 的 client-connection 解析器（0.2.x）要求失败信封带 details 对象；缺了会把业务错误当成 transport 错误。
    if (typeof endpoint !== 'string' || !Object.hasOwn(endpoints, endpoint)) {
      return { ok: false, error: { code: 'bad-request', message: `未知 endpoint：${endpoint}`, details: {} } }
    }
    const handler = endpoints[endpoint]
    try {
      const run = () => fileWrites.has(endpoint) ? withVaultWrite(() => handler(payload), { exclusive: true }) : handler(payload)
      const configuring = ['saveSettings', 'configFile', 'settings', 'archiveOverview', 'migrateArchived'].includes(endpoint)
      const pending = configuring ? queueSettings(run) : run()
      const value = await pending
      return { ok: true, value }
    } catch (error) {
      const code = typeof error?.code === 'string' ? error.code : 'fs-failed'
      return { ok: false, error: { code, message: error?.message ?? String(error), details: {} } }
    }
  }

  return dispatch
}

export { createDispatcher }
