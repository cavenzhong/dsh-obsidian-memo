/** AI 评论的模型选择：校验 `{ provider, model }` 并按稳定 key 比较。 */
function normalizeModelSelection(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const provider = typeof raw.provider === 'string' ? raw.provider.trim() : '';
  const model = typeof raw.model === 'string' ? raw.model.trim() : '';
  return provider !== '' && model !== '' ? { provider, model } : null;
}

function modelSelectionKey(raw) {
  const value = normalizeModelSelection(raw);
  return value ? `${value.provider}\u0000${value.model}` : '';
}

function sameModelSelection(a, b) {
  return modelSelectionKey(a) === modelSelectionKey(b);
}

function modelSelectionLabel(raw, fallback = '') {
  const value = normalizeModelSelection(raw);
  if (!value) return fallback;
  return `${value.provider} / ${value.model}`;
}

export { normalizeModelSelection, modelSelectionKey, sameModelSelection, modelSelectionLabel };
