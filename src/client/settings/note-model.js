/** 设置中的单便签覆盖，使用同一份模型目录，保留离线清除能力。 */
import { h } from '../react.js';
import { modelSelectionKey } from '../../shared/ai-model.js';
import { modelOptions } from '../ai/model-options.js';

export function noteModelField(t, catalog, note, disabled) {
  const options = modelOptions(catalog.models, note.value);
  return h('label', { className: 'SN_field' },
    h('span', { className: 'SN_fieldLabel' }, t('settings.noteModel', { title: note.title })),
    h('select', { className: 'SN_select', value: modelSelectionKey(note.value), disabled,
      onChange: (event) => note.onChange(options.find(({ key }) => key === event.target.value)?.model || null) },
      h('option', { value: '' }, t('settings.noteModelDefault')),
      options.map(({ key, label }) => h('option', { key, value: key }, label))),
    h('span', { className: 'SN_fieldHint' }, t('settings.noteModelHint')));
}
