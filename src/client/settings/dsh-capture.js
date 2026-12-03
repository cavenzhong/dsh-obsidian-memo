/** 设置 · 从 DSH 对话保存：入口开关只记在当前浏览器，默认打开。 */
import { settingsSection } from './section.js';
import { h } from '../react.js';
import { useDshCaptureEnabled, writeDshCaptureEnabled } from '../dsh/capture-state.js';

function DshCaptureSettings(props) {
  const enabled = useDshCaptureEnabled();
  return settingsSection(props.t('settings.dshCapture'), { 'data-settings-tab': 'notes-dsh-capture' },
    h('label', { className: 'SN_imageSettingToggle' },
      h('input', {
        type: 'checkbox',
        checked: enabled,
        onChange: (event) => writeDshCaptureEnabled(event.target.checked),
      }),
      props.t('settings.dshCaptureEnabled')),
    h('p', { className: 'SN_fieldHint' }, props.t('settings.dshCaptureHint')));
}

export { DshCaptureSettings };
