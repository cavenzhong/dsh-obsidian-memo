import test from 'node:test'
import assert from 'node:assert/strict'
import { captureNodes, flush, getTestApi, hookRunner, loadClient } from '../../test-support/client.mjs'

const MODELS = [
  { provider: 'deepseek-account', model: 'deepseek-flash', label: 'DeepSeek / Flash' },
  { provider: 'neko-gemini', model: 'gemini-2.5-pro', label: 'NEKO / Gemini' },
]

test('单便签模型覆盖：只记在当前浏览器，按仓库与便签路径保存，可清除', (t) => {
  const { mod, storage } = loadClient(t)
  const api = getTestApi(mod)
  const storageKey = 'dsh-sticky-notes.noteModels.v1'
  storage.setItem(storageKey, '{"/vault":{"/vault/old.md":{"provider":"neko-gemini","model":"gemini-2.5-pro"}}}')
  assert.deepEqual(api.aiModels.readNoteModel('/vault', '/vault/old.md'), {
    provider: 'neko-gemini', model: 'gemini-2.5-pro',
  })
  api.aiModels.writeNoteModel('/vault', '/vault/old.md', null)
  assert.equal(api.aiModels.readNoteModel('/vault', '/vault/A.md'), null)
  api.aiModels.writeNoteModel('/vault', '/vault/A.md', { provider: 'deepseek-account', model: 'deepseek-flash' })
  assert.deepEqual(api.aiModels.readNoteModel('/vault', '/vault/A.md'), {
    provider: 'deepseek-account', model: 'deepseek-flash',
  })
  assert.deepEqual(api.aiModels.readNoteModel('/other-vault', '/vault/A.md'), null, '不同仓库互不影响')
  assert.ok(storage.getItem(storageKey).includes('/vault/A.md'))
  api.aiModels.writeNoteModel('/vault', '/vault/A.md', null)
  assert.equal(api.aiModels.readNoteModel('/vault', '/vault/A.md'), null)
  assert.equal(storage.getItem(storageKey), '{}')
})

test('useAiModels：读取默认模型与目录，失败时给出错误且不阻塞', async (t) => {
  const runner = hookRunner(t)
  let state = runner.render(runner.api.hooks.useAiModels, {
    request: async () => ({ default: MODELS[0], models: MODELS }),
  })
  await flush()
  state = runner.render(runner.api.hooks.useAiModels, {
    request: async () => ({ default: MODELS[0], models: MODELS }),
  })
  await flush()
  state = runner.render(runner.api.hooks.useAiModels, {
    request: async () => ({ default: MODELS[0], models: MODELS }),
  })
  assert.equal(state.loading, false)
  assert.deepEqual(state.models, MODELS)
  assert.equal(state.default.label, 'DeepSeek / Flash')

  const failed = hookRunner(t)
  failed.render(failed.api.hooks.useAiModels, { request: async () => { throw new Error('offline') } })
  await flush()
  const errorState = failed.render(failed.api.hooks.useAiModels, { request: async () => { throw new Error('offline') } })
  assert.equal(errorState.loading, false)
  assert.deepEqual(errorState.models, [])
  assert.match(errorState.error, /offline/)
})

test('AI 设置：选择默认模型时写回对象，跟随 DSH 默认时写回 null', async (t) => {
  const runner = hookRunner(t)
  const changes = []
  const props = {
    t: (key) => key,
    value: null,
    disabled: false,
    onChange: (value) => changes.push(value),
    request: async () => ({ default: MODELS[0], models: MODELS }),
  }
  const render = () => captureNodes(runner.render(runner.api.components.AiModelSettings, props))
  render()
  await flush()
  const nodes = render()
  const choices = nodes.filter((node) => node.props.type === 'radio')
  assert.deepEqual(choices.map((node) => node.props.checked), [true, false, false])
  assert.deepEqual(nodes.filter((node) => node.type === 'strong').map((node) => node.children[0]),
    ['settings.aiModelDefault', ...MODELS.map((model) => model.label)])
  choices[2].props.onChange(); choices[0].props.onChange()
  assert.deepEqual(changes, [{ provider: 'neko-gemini', model: 'gemini-2.5-pro' }, null])
})

test('目录只在可见时读取，失败重开重试，成功后切换不重复请求', async (t) => {
  const runner = hookRunner(t)
  let calls = 0
  const request = async () => { if (++calls === 1) throw Error('offline'); return { models: MODELS } }
  const render = (enabled) => runner.render(runner.api.hooks.useAiModels, { enabled, request })
  render(false); await flush(); assert.equal(calls, 0)
  render(true); await flush(); assert.equal(render(true).error, 'offline')
  render(false); render(true); await flush(); assert.deepEqual(render(true).models, MODELS)
  render(false); render(true); await flush(); assert.equal(calls, 2)
})

test('AI 设置：仅在有当前便签时显示单便签选择，目录离线仍可清除', async (t) => {
  const runner = hookRunner(t), changes = []
  const props = { t: key => key, request: async () => { throw Error('offline') } }
  const render = note => captureNodes(runner.render(runner.api.components.AiModelSettings, { ...props, note }))
  const note = { title: 'N', value: MODELS[0], onChange: model => changes.push(model) }
  assert.ok(!render(null).some(node => node.type === 'select'))
  await flush()
  const select = render(note).find(node => node.type === 'select')
  assert.deepEqual(captureNodes(select).filter(node => node.type === 'option').map(node => node.props.value), ['', select.props.value])
  assert.ok(select.props.value.includes('deepseek-flash'))
  select.props.onChange({ target: { value: '' } }); assert.deepEqual(changes, [null])
})
