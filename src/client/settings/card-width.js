import { CARD_WIDTH_PRESETS, normalizeCardMinWidth } from '../../shared/card-layout.js';
import { h } from '../react.js';

export function CardWidthSettings({ t, value, disabled, zen, onChange }) {
  const width = normalizeCardMinWidth(value);
  const index = CARD_WIDTH_PRESETS.findIndex((preset) => preset.width === width);
  const label = t('settings.cardMinWidth');
  const labels = CARD_WIDTH_PRESETS.map(({ id }) => t('settings.cardMinWidth.' + id));
  return h('section', { className: 'SN_drawerSection' },
    h('label', { className: 'SN_field' },
      h('span', { className: 'SN_drawerSectionTitle' }, label),
      h('input', {
        className: 'SN_cardWidthSlider', type: 'range', value: index + 1, disabled,
        min: 1, max: CARD_WIDTH_PRESETS.length, step: 1,
        'aria-label': label, 'aria-valuetext': labels[index],
        onChange: (event) => onChange(CARD_WIDTH_PRESETS[event.currentTarget.valueAsNumber - 1].width),
      }),
      h('span', { className: 'SN_cardWidthScale', 'aria-hidden': 'true' },
        CARD_WIDTH_PRESETS.map(({ id }, index) => h('span', { key: id }, labels[index])))),
    h('p', { className: 'SN_drawerSectionHint' }, t(zen ? 'settings.cardMinWidthZenHint' : 'settings.cardMinWidthHint')),
  );
}
