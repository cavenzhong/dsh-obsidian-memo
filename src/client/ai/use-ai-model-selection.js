/** 组合 DSH 模型目录、设置默认与单便签覆盖，供阅读抽屉和评论请求使用。 */
import { normalizeModelSelection, modelSelectionLabel } from '../../shared/ai-model.js';
import { findCatalogModel, readNoteModel, writeNoteModel } from './note-models.js';
import { useAiModels } from './use-ai-models.js';

function useAiModelSelection({ request, enabled, vaultPath, aiModel }) {
  const aiModels = useAiModels({ request, enabled });
  const settingsModel = normalizeModelSelection(aiModel);
  const defaultModelLabel = settingsModel
    ? (findCatalogModel(aiModels.models, settingsModel)?.label || modelSelectionLabel(settingsModel))
    : '';
  const noteModelFor = (note) => readNoteModel(vaultPath, note && note.path);
  const writeNoteModelFor = (note, model) => { if (note) writeNoteModel(vaultPath, note.path, model); };
  return { aiModels, noteModelFor, writeNoteModelFor, defaultModelLabel };
}

export { useAiModelSelection };
