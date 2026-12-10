import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { apply, name } from 'dsh-obsidian-memo'

test('Host, DSH patch and translations are available without development files', async () => {
  assert.equal(name, 'sticky-notes')
  assert.equal(typeof apply, 'function')
  const patch = await readFile(new URL(import.meta.resolve('dsh-obsidian-memo/cordis.patch.yml')), 'utf8')
  assert.match(patch, /id: sticky-notes/)
  for (const language of ['en', 'zh']) {
    const text = await readFile(new URL(import.meta.resolve(`dsh-obsidian-memo/locale/${language}.json`)), 'utf8')
    assert.ok(JSON.parse(text).meta.description)
  }
})

test('browser entry registers with the simulated DSH loader, without development exports', async () => {
  const client = await readFile(new URL(import.meta.resolve('dsh-obsidian-memo/client')), 'utf8')
  let registered
  runInNewContext(client, { window: { __ModuleLoader__: { load(entry) { registered = entry } } } })
  assert.equal(registered.id, 'dsh-obsidian-memo')
  assert.equal(typeof registered.factory, 'function')
  assert.doesNotMatch(client, /\b__test\b/)
})
