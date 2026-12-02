import assert from 'node:assert/strict'
import { symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import { SEARCH_BATCH_SIZE, SEARCH_QUERY_LIMIT } from '../../src/shared/note-search.js'
import { makeCase, writeFileDeep } from '../../test-support/host.mjs'

test('searchNotes 匹配完整正文，不把 frontmatter、摘要或正则表达式当成正文', async () => {
  const tail = '末尾关键字 Memo.*'
  const c = await makeCase({ notes: {
    'long.md': '---\nlabel: meta-only\n---\n# 标题\n\n' + '没有关键词的段落\n\n'.repeat(1000) + tail,
    'similar.md': 'memo abc',
  } })
  const { value: state } = await c.call('state')
  const summary = state.notes.find(({ path }) => path === c.seeded['long.md'])
  assert.equal(summary.body, undefined)
  assert.doesNotMatch(summary.excerpt, /末尾关键字/)
  const search = async (query) => (await c.call('searchNotes', { query, paths: Object.values(c.seeded) })).value.matches
  assert.deepEqual(await search('  末尾关键字 mEmO.* '), [summary.path])
  assert.deepEqual(await search('meta-only'), [])
  assert.deepEqual(await search('memo.'), [summary.path])
  assert.deepEqual(await search('   '), [])

  await writeFile(summary.path, '更新后的正文')
  await c.call('state', { knownRevision: state.revision })
  assert.deepEqual(await search('memo.*'), [], '外部修改后不能命中旧缓存')
  assert.deepEqual(await search('更新后的正文'), [summary.path])
})

test('searchNotes 限制请求大小并跳过仓库外、隐藏和越界符号链接路径', async () => {
  const c = await makeCase({ notes: { 'safe.md': 'secret' } })
  const outside = join(c.dir, 'outside.md')
  const hidden = join(c.vault, '.obsidian', 'hidden.md')
  const link = join(c.notesDir, 'link.md')
  await writeFileDeep(outside, 'secret')
  await writeFileDeep(hidden, 'secret')
  await symlink(outside, link)
  const path = c.seeded['safe.md']
  const result = await c.call('searchNotes', { query: 'secret', paths: [outside, hidden, link, path, path] })
  assert.deepEqual(result, { ok: true, value: { matches: [path] } })
  for (const payload of [null, { query: 'a', paths: Array(SEARCH_BATCH_SIZE + 1).fill(path) },
    { query: 'a'.repeat(SEARCH_QUERY_LIMIT + 1), paths: [path] }, { query: 'a', paths: [null] }]) {
    const rejected = await c.call('searchNotes', payload)
    assert.equal(rejected.ok, false)
    assert.equal(rejected.error.code, 'bad-request')
  }
})
