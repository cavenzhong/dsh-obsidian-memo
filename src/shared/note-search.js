/** Shared search limits and literal, case-insensitive matching normalization. */
export const SEARCH_QUERY_LIMIT = 1024
export const SEARCH_BATCH_SIZE = 64

export function normalizeSearchQuery(value) {
  return typeof value === 'string' ? value.slice(0, SEARCH_QUERY_LIMIT).trim().toLowerCase() : ''
}
