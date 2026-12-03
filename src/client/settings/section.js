/** 原生 disclosure 保留键盘交互与内容节点；折叠不重建输入框或设置草稿。 */
import { h } from '../react.js';

export function settingsSection(title, { icon, className = '', ...attrs }, ...children) {
  return h('details', { ...attrs, className: `SN_settingsSection ${className}`.trim(), open: true },
    h('summary', { className: 'SN_settingsSummary' }, icon, h('span', null, title)),
    h('div', { className: 'SN_settingsSectionBody' }, ...children));
}
