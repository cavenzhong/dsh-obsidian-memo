import { archivePeriod } from '../../shared/archive.js';
import { panelIsVisible } from '../data/visibility.js';
import { React } from '../react.js';
import { isAbortError } from '../utils.js';

export function useArchiveSchedule({ configured, settings, openedAt, blocked, panelRef, request, refreshNow, t, pushToast, pushErrorToast }) {
  const [pending, setPending] = React.useState(null);
  const [moving, setMoving] = React.useState(false);
  const running = React.useRef(false);
  const attempted = React.useRef(null);
  const handled = React.useRef(null);
  const { vaultPath, notesDir, archiveDir, archiveKey, archiveLayout, archiveFrequency, archiveMoveEnabled } = settings;
  const expected = settings.configFile?.revision;
  const period = archivePeriod(archiveFrequency, new Date(openedAt));
  const enabled = configured && archiveMoveEnabled && vaultPath && archiveDir && expected && period;
  const storageKey = `dsh-sticky-notes.archiveSchedule.v1:${vaultPath}`;
  const receipt = JSON.stringify([notesDir, archiveDir, archiveKey, archiveLayout, archiveFrequency, period]);
  const opening = enabled ? JSON.stringify([storageKey, receipt, expected, openedAt]) : null;
  const handlers = React.useRef(null);
  handlers.current = { request, refreshNow, t, pushToast, pushErrorToast };

  function markHandled() {
    handled.current = { storageKey, receipt };
    try { window.localStorage.setItem(storageKey, receipt); } catch { /* Keep this mount's receipt. */ }
  }

  React.useEffect(() => {
    if (!opening || blocked || moving || attempted.current === opening || !panelIsVisible(panelRef.current)) return undefined;
    if (handled.current?.storageKey === storageKey && handled.current.receipt === receipt) return undefined;
    try { if (window.localStorage.getItem(storageKey) === receipt) return undefined; } catch { /* Storage is optional. */ }
    let current = true;
    handlers.current.request('archiveOverview', { expected }).then((value) => {
      if (!current || !panelIsVisible(panelRef.current)) return;
      attempted.current = opening;
      if (value.count > 0) setPending({ ...value, opening });
      else markHandled();
    }).catch((error) => {
      if (!current || isAbortError(error) || !panelIsVisible(panelRef.current)) return;
      attempted.current = opening;
      handlers.current.pushErrorToast(error);
    });
    return () => { current = false; };
  }, [opening, blocked, moving]);

  const confirmation = !blocked && pending && pending.opening === opening ? pending : null;
  const cancel = () => setPending(null);
  async function confirm() {
    if (!confirmation || running.current) return;
    running.current = true;
    cancel();
    setMoving(true);
    try {
      const result = await handlers.current.request('migrateArchived', { confirm: true, expected, plan: confirmation.plan });
      markHandled();
      const { t, pushToast, refreshNow } = handlers.current;
      pushToast({ kind: result.failures.length ? 'info' : 'success', text: t('settings.archiveResult', { moved: result.moved, failed: result.failures.length }) });
      await refreshNow(false);
    } catch (error) {
      if (!isAbortError(error)) handlers.current.pushErrorToast(error);
    } finally {
      running.current = false;
      setMoving(false);
    }
  }

  return { confirmation, cancel, confirm };
}
