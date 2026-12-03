/** 设置 · AI 评论默认模型：模型目录来自 DSH，null 表示跟随 DSH 默认模型。 */
import { h } from '../react.js';
import { normalizeModelSelection, modelSelectionKey, sameModelSelection, modelSelectionLabel } from '../../shared/ai-model.js';
import { useAiModels } from '../ai/use-ai-models.js';

function AiModelSettings(props) {
  const { t, value, request, disabled, onChange } = props;
  const catalog = useAiModels({ request });
  const current = normalizeModelSelection(value);
  const currentKey = modelSelectionKey(current);
  const models = Array.isArray(catalog.models) ? catalog.models : [];
  const known = models.some((model) => sameModelSelection(model, current));
  const defaultLabel = catalog.default && typeof catalog.default.label === 'string' ? catalog.default.label : '';
  const followLabel = defaultLabel ? t('settings.aiModelDefaultWith', { label: defaultLabel }) : t('settings.aiModelDefault');
  const selectDisabled = Boolean(disabled) || catalog.loading;

  function choose(event) {
    const key = event.target.value;
    if (key === '') { onChange(null); return; }
    const model = models.find((item) => modelSelectionKey(item) === key)
      || (currentKey === key ? current : null);
    onChange(normalizeModelSelection(model));
  }

  return h('section', { className: 'SN_drawerSection', 'data-settings-tab': 'ai-model' },
    h('div', { className: 'SN_drawerSectionHead' },
      h('h3', { className: 'SN_drawerSectionTitle' }, t('settings.aiModel'))),
    h('p', { className: 'SN_drawerSectionHint' }, t('settings.aiModelHint')),
    h('label', { className: 'SN_field' }, t('settings.aiModelField'),
      h('select', {
        className: 'SN_textInput',
        value: currentKey,
        disabled: selectDisabled,
        'aria-label': t('settings.aiModelField'),
        onChange: choose,
      },
        h('option', { value: '' }, followLabel),
        models.map((model) => h('option', {
          key: modelSelectionKey(model),
          value: modelSelectionKey(model),
        }, model.label || modelSelectionLabel(model))),
        current && !known ? h('option', { value: currentKey }, modelSelectionLabel(current)) : null),
      catalog.loading ? h('p', { className: 'SN_fieldHint' }, t('settings.aiModelLoading')) : null,
      catalog.error ? h('p', { className: 'SN_fieldHint' }, t('settings.aiModelError')) : null,
      !catalog.loading && !catalog.error && models.length === 0
        ? h('p', { className: 'SN_fieldHint' }, t('settings.aiModelEmpty')) : null));
}

export { AiModelSettings };
