/** 默认模型设置：跟随 DSH 或固定一个模型。修改通过设置草稿保存。 */
import { noteModelField } from './note-model.js';
import { settingsSection } from './section.js';
import { h } from '../react.js';
import { normalizeModelSelection, modelSelectionKey } from '../../shared/ai-model.js';
import { modelOptions } from '../ai/model-options.js';
import { useAiModels } from '../ai/use-ai-models.js';

function AiModelSettings({ t, value, note, request, active = true, disabled, onChange }) {
  const catalog = useAiModels({ request, enabled: active });
  const current = modelSelectionKey(value);
  const options = active ? modelOptions(catalog.models, value) : [];
  function choice(key, label, detail, model) {
    return h('label', { key, className: 'SN_modelChoice', 'data-active': key === current },
      h('input', { type: 'radio', name: 'SN_defaultCommentModel', checked: key === current, disabled,
        onChange: () => onChange(normalizeModelSelection(model)) }),
      h('span', { className: 'SN_modelChoiceText' }, h('strong', null, label), detail && h('small', null, detail)));
  }
  const status = catalog.loading ? 'settings.aiModelLoading' : catalog.error ? 'settings.aiModelError'
    : options.length === 0 ? 'settings.aiModelEmpty' : null;
  return settingsSection(t('settings.aiModel'), { 'data-settings-tab': 'ai-model' },
    h('p', { className: 'SN_drawerSectionHint' }, t('settings.aiModelHint')),
    h('div', { className: 'SN_modelChoices', role: 'radiogroup', 'aria-label': t('settings.aiModelField') },
      choice('', t('settings.aiModelDefault'), catalog.default?.label, null),
      options.length > 0 && h('div', { className: 'SN_modelCatalog' }, options.map(({ key, label, model }) =>
        choice(key, label, model.model, model)))),
    active && note && noteModelField(t, catalog, note, disabled),
    status && h('p', { className: 'SN_fieldHint', role: 'status' }, t(status)));
}

export { AiModelSettings };
