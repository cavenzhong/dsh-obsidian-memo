/** 设置 · 便签：发送到 DeepSeek 的默认工作区与直发形式。 */
import { settingsSection } from './section.js';
import {
  normalizeSendSettings, resolveSendTarget, sendFormatOf, workspaceDisplayName,
} from '../../shared/send.js';
import { h } from '../react.js';

function DeepSeekSendSettings(props) {
  const { t, value, workspaces, defaultId, primaryId, disabled, onChange } = props;
  const current = normalizeSendSettings(value);
  const items = workspaces && Array.isArray(workspaces.items) ? workspaces.items : [];
  const primary = defaultId || primaryId || (items[0] && items[0].workspaceId) || '';
  const target = resolveSendTarget(items, primary, current);
  const selectedId = target?.workspaceId || '';
  const controlsDisabled = Boolean(disabled) || !current.skipMenu;

  function patch(patchValue) {
    onChange(Object.assign({}, current, patchValue));
  }

  function toggleSkipMenu(checked) {
    const next = Object.assign({}, current, { skipMenu: checked });
    if (checked && !next.workspaceId) {
      const fallback = resolveSendTarget(items, primary, next);
      if (fallback) {
        next.workspaceId = fallback.workspaceId;
        next.workspacePath = fallback.path || '';
        next.workspaceTitle = fallback.title || '';
      }
    }
    onChange(next);
  }

  function chooseWorkspace(id) {
    const workspace = items.find((item) => item.workspaceId === id);
    if (!workspace) return;
    patch({ workspaceId: workspace.workspaceId, workspacePath: workspace.path || '', workspaceTitle: workspace.title || '' });
  }

  return settingsSection(t('settings.deepseekSend'), { 'data-settings-tab': 'notes-deepseek' },
    h('label', { className: 'SN_imageSettingToggle' },
      h('input', {
        type: 'checkbox',
        disabled: Boolean(disabled),
        checked: current.skipMenu,
        onChange: (event) => toggleSkipMenu(event.target.checked),
      }),
      t('settings.deepseekSkipMenu'),
    ),
    h('p', { className: 'SN_fieldHint' }, t('settings.deepseekSendHint')),
    h('div', { className: 'SN_sendSettingsFields', 'data-enabled': current.skipMenu ? 'true' : 'false' },
      h('label', { className: 'SN_field' }, t('settings.deepseekWorkspace'),
        h('select', {
          className: 'SN_textInput',
          disabled: controlsDisabled || items.length === 0,
          value: selectedId,
          'aria-label': t('settings.deepseekWorkspace'),
          onChange: (event) => chooseWorkspace(event.target.value),
        },
          items.map((workspace) => h('option', {
            key: workspace.workspaceId,
            value: workspace.workspaceId,
          }, workspaceDisplayName(workspace, t('send.defaultWorkspace'))
            + (workspace.workspaceId === primary ? ' · ' + t('send.defaultBadge') : ''))),
          target ? null : h('option', { value: '' }, t('send.noWorkspaces')),
        ),
      ),
      h('label', { className: 'SN_field' }, t('settings.deepseekFormat'),
        h('select', {
          className: 'SN_textInput',
          disabled: Boolean(disabled),
          value: sendFormatOf(current.format),
          'aria-label': t('settings.deepseekFormat'),
          onChange: (event) => patch({ format: event.target.value, formatChosen: true }),
        },
          h('option', { value: 'auto' }, t('settings.deepseekFormat.auto')),
          h('option', { value: 'text' }, t('settings.deepseekFormat.text')),
          h('option', { value: 'document' }, t('settings.deepseekFormat.document')),
        ),
      ),
    ),
    current.format === 'auto'
      ? h('p', { className: 'SN_fieldHint SN_sendAutoHint' }, t('settings.deepseekFormat.autoHint'))
      : null,
    items.length === 0
      ? h('p', { className: 'SN_fieldHint SN_sendSettingsEmpty' },
        workspaces && workspaces.phase === 'pending' ? t('send.loadingWorkspaces') : t('send.noWorkspaces'))
      : null,
  );
}

export { DeepSeekSendSettings };
