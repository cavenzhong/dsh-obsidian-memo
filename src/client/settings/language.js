/** 浏览器级界面偏好，不参与设置草稿或 Host 配置。 */
import { settingsSection } from './section.js';
import { h } from '../react.js';

function LanguageSettings({ t, value = 'system', onChange }) {
  return settingsSection(t('settings.language'), {},
    h('div', { className: 'SN_languageSelect' },
      h('select', { className: 'SN_select', 'aria-label': t('settings.language'), value, disabled: !onChange, onChange: (event) => onChange?.(event.target.value) },
        h('option', { value: 'system' }, t('settings.languageSystem')),
        h('option', { value: 'zh', lang: 'zh-CN' }, '简体中文'),
        h('option', { value: 'en', lang: 'en' }, 'English'))),
    h('p', { className: 'SN_fieldHint' }, t('settings.languageHint')));
}

export { LanguageSettings };
