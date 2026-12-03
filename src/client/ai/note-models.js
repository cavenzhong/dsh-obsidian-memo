/** 每张便签的 AI 模型覆盖；只记在当前浏览器，不写仓库或 config.json。 */
import { normalizeModelSelection, sameModelSelection } from '../../shared/ai-model.js';

const NOTE_MODELS_KEY = 'dsh-sticky-notes.noteModels.v1';

function storage() {
  try {
    return globalThis.window && globalThis.window.localStorage ? globalThis.window.localStorage : null;
  } catch (error) {
    return null;
  }
}

function readMap(store) {
  try {
    const parsed = JSON.parse(store.getItem(NOTE_MODELS_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    return {};
  }
}

function readNoteModel(vaultPath, notePath) {
  if (typeof vaultPath !== 'string' || typeof notePath !== 'string' || notePath === '') return null;
  const store = storage();
  if (!store) return null;
  const map = readMap(store);
  const vault = map[vaultPath];
  if (!vault || typeof vault !== 'object' || Array.isArray(vault)) return null;
  return normalizeModelSelection(vault[notePath]);
}

function writeNoteModel(vaultPath, notePath, model) {
  if (typeof vaultPath !== 'string' || typeof notePath !== 'string' || notePath === '') return;
  const store = storage();
  if (!store) return;
  const map = readMap(store);
  const vault = map[vaultPath] && typeof map[vaultPath] === 'object' && !Array.isArray(map[vaultPath]) ? { ...map[vaultPath] } : {};
  const selection = normalizeModelSelection(model);
  if (selection) vault[notePath] = selection;
  else delete vault[notePath];
  if (Object.keys(vault).length === 0) delete map[vaultPath];
  else map[vaultPath] = vault;
  try { store.setItem(NOTE_MODELS_KEY, JSON.stringify(map)); } catch (error) { /* 存储不可用时只影响本次覆盖 */ }
}

/** 找出模型目录里的同一项；用于显示友好名称。 */
function findCatalogModel(models, selection) {
  const value = normalizeModelSelection(selection);
  if (!value || !Array.isArray(models)) return null;
  return models.find((item) => sameModelSelection(item, value)) || null;
}

export { NOTE_MODELS_KEY, readNoteModel, writeNoteModel, findCatalogModel };
