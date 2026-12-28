/** Pure drag-hint rules: auto/forced send modes change the text shown above the dragged card. */
import { resolveSendFormat, sendFormatOf } from '../../shared/send.js';

/** Resolve the format a drag will use; `auto` means the note size is still unknown. */
function dragSendMode(format, plan, metaKey, altKey) {
  const requested = sendFormatOf(format);
  const autoFormat = plan && plan.format === 'auto' ? plan.autoFormat : undefined;
  return resolveSendFormat(requested, {
    metaKey: Boolean(metaKey),
    altKey: Boolean(altKey),
    autoFormat: autoFormat,
  });
}

function dragForcePrefix(metaKey, altKey, t) {
  if (metaKey) return t('drag.forceDocument');
  if (altKey) return t('drag.forceText');
  return '';
}

/**
 * Choose the release hint for the current target and modifiers.
 * @param {object} options - target info, send settings, resolved plan, modifiers and translator.
 * @returns {string}
 */
export function dragHintText(options) {
  const {
    t, action, hostKind, workspaceLabel = '', format, plan, metaKey, altKey, deepSeekSkipMenu, allArchived,
  } = options;
  if (action === 'archive') return t(allArchived ? 'drag.releaseUnarchive' : 'drag.releaseArchive');
  if (action === 'delete') return t('drag.release');
  if (action === 'workspace') return t('drag.releaseWorkspace', { label: workspaceLabel || '' });
  if (action !== 'host' && action !== 'deepseek') return '';
  const mode = dragSendMode(format, plan, metaKey, altKey);
  const prefix = dragForcePrefix(metaKey, altKey, t);
  let key;
  if (action === 'host') {
    const scope = hostKind === 'session' ? 'Session' : 'Workspace';
    key = mode === 'document' ? `drag.hostDocument${scope}`
      : mode === 'text' ? `drag.hostText${scope}` : `drag.hostAuto${scope}`;
  } else if (mode === 'document') {
    key = deepSeekSkipMenu ? 'drag.deepseekDocumentDirect' : 'drag.deepseekDocumentMenu';
  } else if (mode === 'text') {
    key = deepSeekSkipMenu ? 'drag.deepseekTextDirect' : 'drag.deepseekTextMenu';
  } else {
    key = deepSeekSkipMenu ? 'drag.deepseekAutoDirect' : 'drag.releaseDeepSeek';
  }
  const base = action === 'host' ? t(key, { label: workspaceLabel || t('drag.currentProject') }) : t(key);
  return prefix ? `${prefix} · ${base}` : base;
}
