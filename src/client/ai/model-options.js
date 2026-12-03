/** 目录可能离线或已移除某个模型，始终保留当前选择和恢复默认的入口。 */
import { modelSelectionKey, modelSelectionLabel } from '../../shared/ai-model.js';

export function modelOptions(models, current) {
  const options = models.map((model) => ({ model, key: modelSelectionKey(model), label: model.label || modelSelectionLabel(model) }));
  const key = modelSelectionKey(current);
  if (key && !options.some((option) => option.key === key)) options.push({ model: current, key, label: modelSelectionLabel(current) });
  return options;
}
