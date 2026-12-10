import { ARCHIVE_FREQUENCIES, defaultArchiveKey } from '../../shared/archive.js';
import { React, h } from '../react.js';
import { vaultRelative } from '../utils.js';
import { VaultFolderPicker } from './paths.js';
import { settingsSection } from './section.js';

export function ArchiveSettings({ t, draft, saved, request, disabled, folderProps, onPatch, onMigrated, active, revision }) {
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState(null);
  const [overview, setOverview] = React.useState(null);
  const [confirm, setConfirm] = React.useState(null);
  const [refresh, setRefresh] = React.useState(0);
  const expected = saved?.configFile?.revision;
  const destination = vaultRelative(draft.vaultPath, draft.archiveDir);
  const defaultKey = defaultArchiveKey(t('ui.locale'));
  const canMigrate = Boolean(saved?.archiveMoveEnabled && draft.archiveMoveEnabled && destination && draft.vaultPath === saved.vaultPath
    && vaultRelative(saved.vaultPath, draft.notesDir) === vaultRelative(saved.vaultPath, saved.notesDir)
    && destination === vaultRelative(saved.vaultPath, saved.archiveDir)
    && (draft.archiveLayout || 'tree') === (saved.archiveLayout || 'tree')
    && (draft.archiveFrequency || 'manual') === (saved.archiveFrequency || 'manual')
    && (draft.archiveKey || '').trim() === (saved.archiveKey || '') && draft.operationEngine === saved.operationEngine);

  React.useEffect(() => {
    setOverview(null);
    setConfirm(null);
    if (!active || !canMigrate) return undefined;
    let current = true;
    request('archiveOverview', { expected }).then((value) => {
      if (current) setOverview(value);
    }).catch((error) => {
      if (current) setOverview({ error: error.message });
    });
    return () => { current = false; };
  }, [active, canMigrate, expected, revision, refresh]);

  async function migrate() {
    if (!canMigrate || busy || !confirm) return;
    setBusy(true);
    setResult(null);
    setConfirm(null);
    try {
      const result = await request('migrateArchived', { confirm: true, expected, plan: confirm.plan });
      setResult(result);
      onMigrated?.();
    } catch (error) {
      setResult({ error: error.message });
    } finally {
      setBusy(false);
      setRefresh((value) => value + 1);
    }
  }

  return settingsSection(t('settings.archive'), { className: 'SN_archiveSettings' },
    h('label', { className: 'SN_archiveProperty' }, h('span', null, t('settings.archiveKey')),
      h('input', { type: 'text', className: 'SN_textInput', maxLength: 100,
        value: draft.archiveKey ?? '', placeholder: defaultKey, disabled: disabled || busy,
        onChange: (event) => onPatch({ archiveKey: event.target.value }),
      })),
    h('p', { className: 'SN_fieldHint' }, t('settings.archiveHint', { key: defaultKey })),
    h('label', { className: 'SN_archiveEnabled' },
      h('input', { type: 'checkbox', checked: Boolean(draft.archiveMoveEnabled), disabled: disabled || busy,
        onChange: (event) => onPatch({ archiveMoveEnabled: event.target.checked }),
      }), t('settings.archiveAdvanced')),
    draft.archiveMoveEnabled && h('div', { className: 'SN_archiveAdvanced' },
      h('div', { className: 'SN_archiveDestination' },
        h(VaultFolderPicker, { ...folderProps, t, label: t('settings.archiveDir'), placeholder: t('settings.archiveDir'),
          value: draft.archiveDir || '', disabled: disabled || busy,
          onChange: (archiveDir) => onPatch({ archiveDir }),
          onPick: () => request('pickDirectory', { vaultPath: draft.vaultPath }).then((result) => result.path),
        }),
        h('select', { className: 'SN_textInput SN_archiveSelect', 'aria-label': t('settings.archiveLayout'),
          value: draft.archiveLayout || 'tree', disabled: disabled || busy,
          onChange: (event) => onPatch({ archiveLayout: event.target.value }),
        }, ['flat', 'tree'].map((layout) => h('option', { key: layout, value: layout }, t('settings.archiveLayout.' + layout)))),
      ),
      h('div', { className: 'SN_archiveActions' },
        h('button', { type: 'button', className: 'SN_primaryBtn SN_archiveMigrate',
          disabled: disabled || busy || !canMigrate || !overview?.count, onClick: () => setConfirm(overview),
        }, busy ? t('settings.archiveMigrating') : t('settings.archiveMigrate', { count: overview?.count ?? (canMigrate && !overview ? '…' : 0) })),
        h('select', { className: 'SN_textInput SN_archiveSelect', 'aria-label': t('settings.archiveFrequency'),
          value: draft.archiveFrequency || 'manual', disabled: disabled || busy,
          onChange: (event) => onPatch({ archiveFrequency: event.target.value }),
        }, ARCHIVE_FREQUENCIES.map((frequency) => h('option', { key: frequency, value: frequency }, t('settings.archiveFrequency.' + frequency)))),
      ),
      h('p', { className: 'SN_fieldHint' }, t(canMigrate ? 'settings.archiveScheduleHint' : 'settings.archiveSaveFirst')),
      overview?.error && h('p', { role: 'status', className: 'SN_fieldHint' }, overview.error),
      confirm && canMigrate && h('div', { className: 'SN_archiveConfirm' },
        h('p', { className: 'SN_fieldHint' }, t('settings.archiveConfirm', { path: destination, count: confirm.count })),
        h('button', { type: 'button', className: 'SN_textBtn', onClick: () => setConfirm(null) }, t('settings.cancel')),
        h('button', { type: 'button', className: 'SN_primaryBtn', onClick: migrate, disabled }, t('settings.archiveConfirmAction'))),
      result && h('div', { role: 'status', className: 'SN_fieldHint' },
        result.error || t('settings.archiveResult', { moved: result.moved, failed: result.failures.length }),
        result.failures?.length > 0 && h('ul', null, result.failures.map(({ path, message }) => h('li', { key: path }, `${path} · ${message}`)))),
    ),
  );
}
