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
  assert.equal(api.aiModels.readNoteModel('/vault', '/vault/A.md'), null)
  api.aiModels.writeNoteModel('/vault', '/vault/A.md', { provider: 'deepseek-account', model: 'deepseek-flash' })
  assert.deepEqual(api.aiModels.readNoteModel('/vault', '/vault/A.md'), {
    provider: 'deepseek-account', model: 'deepseek-flash',
  })
  assert.deepEqual(api.aiModels.readNoteModel('/other-vault', '/vault/A.md'), null, '不同仓库互不影响')
  assert.ok(storage.getItem(api.aiModels.NOTE_MODELS_KEY).includes('/vault/A.md'))
  api.aiModels.writeNoteModel('/vault', '/vault/A.md', null)
  assert.equal(api.aiModels.readNoteModel('/vault', '/vault/A.md'), null)
  assert.equal(storage.getItem(api.aiModels.NOTE_MODELS_KEY), '{}')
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
  const translate = (key, args) => key === 'settings.aiModelDefaultWith' ? `follow:${args.label}` : key
  const props = {
    t: translate,
    value: null,
    disabled: false,
    onChange: (value) => changes.push(value),
    request: async () => ({ default: MODELS[0], models: MODELS }),
  }
  const render = () => captureNodes(runner.render(runner.api.components.AiModelSettings, props))
  render()
  await flush()
  const nodes = render()
  const select = nodes.find((node) => node.props.className === 'SN_textInput')
  assert.ok(select)
  assert.equal(select.props.value, '')
  const options = captureNodes(select).filter((node) => node.type === 'option')
  assert.deepEqual(options.map((node) => node.children[0]), ['follow:DeepSeek / Flash', 'DeepSeek / Flash', 'NEKO / Gemini'])
  select.props.onChange({ target: { value: 'neko-gemini\u0000gemini-2.5-pro' } })
  select.props.onChange({ target: { value: '' } })
  assert.deepEqual(changes, [{ provider: 'neko-gemini', model: 'gemini-2.5-pro' }, null])
})
