/** 设置 · 从 DSH 对话保存：入口开关只记在当前浏览器，默认打开。 */
import { h } from '../react.js';
import { useDshCaptureEnabled, writeDshCaptureEnabled } from '../dsh/capture-state.js';

function DshCaptureSettings(props) {
  const enabled = useDshCaptureEnabled();
  return h('section', { className: 'SN_drawerSection', 'data-settings-tab': 'config-dsh-capture' },
    h('div', { className: 'SN_drawerSectionHead' },
      h('h3', { className: 'SN_drawerSectionTitle' }, props.t('settings.dshCapture'))),
    h('p', { className: 'SN_drawerSectionHint' }, props.t('settings.dshCaptureHint')),
    h('label', { className: 'SN_imageSettingToggle' },
      h('input', {
        type: 'checkbox',
        checked: enabled,
        onChange: (event) => writeDshCaptureEnabled(event.target.checked),
      }),
      props.t('settings.dshCaptureEnabled')));
}

export { DshCaptureSettings };
