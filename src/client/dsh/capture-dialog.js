/** 便签面板里的保存弹窗：选择工作空间，再调用 createNote 落成 Markdown。 */
import { React, h } from '../react.js';
import { clearDshCapture } from './capture-state.js';

function entryLabel(entry, fallback) {
  return entry && typeof entry.label === 'string' && entry.label !== '' ? entry.label : fallback;
}

function DshCaptureLayer(props) {
  const { capture, t, settings, workspaces, request, onCreated, onOpenSettings } = props;
  const [choice, setChoice] = React.useState(workspaces.activeId || '');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState(null);
  const savingRef = React.useRef(false);
  const dismiss = () => { if (!savingRef.current) clearDshCapture(capture.id); };

  React.useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    function onKeyDown(event) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [capture.id]);

  const entries = Array.isArray(workspaces.entries) ? workspaces.entries : [];
  const configured = Boolean(settings && settings.vaultPath && settings.notesDir) && entries.length > 0;
  const selected = entries.find((entry) => entry.id === choice) || entries[0] || null;
  const empty = typeof capture.body !== 'string' || capture.body.trim() === '';
  const session = capture.kind === 'session';
  const title = t(session ? 'dsh.capture.sessionDialogTitle' : 'dsh.capture.answerDialogTitle');
  const kindLabel = t(session ? 'dsh.capture.kindSession' : 'dsh.capture.kindAnswer');

  async function submit() {
    if (saving || savingRef.current || !configured || !selected || empty) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const targetDir = workspaces.targetFor(selected);
      let result;
      // 文件名模式下 Host 不自动加序号；同名时换一个后缀重试，避免保存被卡住。
      for (let attempt = 0; ; attempt += 1) {
        try {
          result = await request('createNote', {
            title: attempt === 0 ? capture.title : `${capture.title} ${attempt + 1}`,
            body: capture.body,
            targetDir,
          });
          break;
        } catch (failure) {
          if (!failure || failure.code !== 'exists' || attempt >= 4) throw failure;
        }
      }
      workspaces.select(selected.id);
      onCreated(result, t('dsh.capture.saved'));
      clearDshCapture(capture.id);
    } catch (failure) {
      savingRef.current = false;
      setSaving(false);
      setError(failure && failure.message ? failure.message : String(failure));
    }
  }

  return h('div', {
    className: 'SN_captureScrim', role: 'presentation', 'data-window-drag-exclude': '',
    onClick: dismiss,
  },
    h('div', {
      className: 'SN_captureDialog', role: 'dialog', 'aria-modal': 'true',
      'aria-label': title,
      onClick: (event) => event.stopPropagation(),
    },
      h('div', { className: 'SN_captureHead' },
        h('h3', { className: 'SN_dshCaptureTitle' }, title),
        h('p', { className: 'SN_dshCaptureHint' }, t('dsh.capture.dialogHint'))),
      h('div', { className: 'SN_dshCapturePreview' },
        h('span', { className: 'SN_captureKind' }, kindLabel),
        h('p', { className: 'SN_captureNoteTitle', title: capture.title }, capture.title)),
      configured
        ? h('div', { className: 'SN_captureWorkspaces', role: 'radiogroup', 'aria-label': t('dsh.capture.workspaceLabel') },
          entries.map((entry) => h('label', { key: entry.id, className: 'SN_captureWorkspace', 'data-active': selected && selected.id === entry.id ? 'true' : 'false' },
            h('input', {
              type: 'radio', name: 'SN_captureWorkspace', value: entry.id,
              autoFocus: Boolean(selected && selected.id === entry.id),
              checked: Boolean(selected && selected.id === entry.id),
              disabled: saving,
              onChange: () => setChoice(entry.id),
            }),
            h('span', { className: 'SN_captureWorkspaceLabel' }, entryLabel(entry, t('workspace.main'))))))
        : h('p', { className: 'SN_captureError' }, t('dsh.capture.noWorkspace')),
      empty ? h('p', { className: 'SN_captureError' }, t('dsh.capture.empty')) : null,
      error ? h('p', { className: 'SN_captureError' }, error) : null,
      !configured && typeof onOpenSettings === 'function'
        ? h('button', { type: 'button', autoFocus: true, className: 'SN_textBtn', onClick: () => { dismiss(); onOpenSettings(); } }, t('dsh.capture.openSettings'))
        : null,
      h('div', { className: 'SN_captureFoot' },
        h('button', {
          type: 'button', className: 'SN_primaryBtn',
          disabled: saving || empty || !configured,
          onClick: submit,
        }, saving ? t('dsh.capture.saving') : t('settings.save')),
        h('button', { type: 'button', className: 'SN_ghostBtn', disabled: saving, onClick: dismiss }, t('dsh.capture.cancel'))),
    ));
}

export { DshCaptureLayer };
