/** On-demand Markdown body search. Only matching paths cross the RPC boundary. */
import { failure, readNoteFile } from '../files.js'
import { getBody } from '../notes.js'
import { normalizeSearchQuery, SEARCH_BATCH_SIZE, SEARCH_QUERY_LIMIT } from '../../src/shared/note-search.js'

const CACHE_BYTES = 8 * 1024 * 1024
const CACHE_ENTRIES = 512
const READ_CONCURRENCY = 8

function createNoteSearch({ assertNotePath, scanner }) {
  const cache = new Map()
  let cacheBytes = 0

  function evict(path) {
    const entry = cache.get(path)
    if (!entry) return
    cache.delete(path)
    cacheBytes -= entry.bytes
  }

  async function readSearchBody(path) {
    // Summary identity changes after edits, scans detecting file changes, or a settings reset.
    const summary = scanner.summary(path)
    const cached = cache.get(path)
    if (cached && cached.summary === summary) {
      cache.delete(path)
      cache.set(path, cached)
      return cached.body
    }
    evict(path)
    const safePath = await assertNotePath(path)
    const body = getBody(await readNoteFile(safePath)).toLowerCase()
    if (summary && scanner.summary(path) === summary) {
      evict(path) // Another pane may have populated this path while the file was being read.
      const bytes = 2 * (body.length + path.length)
      if (bytes <= CACHE_BYTES) {
        cache.set(path, { summary, body, bytes })
        cacheBytes += bytes
        while (cacheBytes > CACHE_BYTES || cache.size > CACHE_ENTRIES) evict(cache.keys().next().value)
      }
    }
    return body
  }

  async function endpointSearchNotes(payload) {
    const { paths, query } = payload || {}
    if (typeof query !== 'string' || query.length > SEARCH_QUERY_LIMIT || !Array.isArray(paths)
      || paths.length > SEARCH_BATCH_SIZE || paths.some((path) => typeof path !== 'string' || !path)) {
      throw failure('bad-request', 'Invalid note search request')
    }
    const keyword = normalizeSearchQuery(query)
    const candidates = [...new Set(paths)]
    const matches = []
    if (!keyword) return { matches }
    for (let i = 0; i < candidates.length; i += READ_CONCURRENCY) {
      const results = await Promise.all(candidates.slice(i, i + READ_CONCURRENCY).map(async (path) => {
        try {
          return (await readSearchBody(path)).includes(keyword) ? path : null
        } catch (error) {
          // A note can be deleted, moved, or leave the vault between state and search.
          if (['bad-request', 'not-found', 'ENOENT', 'ENOTDIR'].includes(error?.code)) return null
          throw error
        }
      }))
      matches.push(...results.filter(Boolean))
    }
    return { matches }
  }

  return endpointSearchNotes
}

export { createNoteSearch }
