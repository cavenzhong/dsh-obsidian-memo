/** Immediately match titles, then resolve full-body matches in bounded, cancellable RPC batches. */
import { normalizeSearchQuery, SEARCH_BATCH_SIZE } from '../../shared/note-search.js';
import { React } from '../react.js';
import { callRpc } from '../runtime.js';

function useNoteSearch(notes, text, vaultPath) {
  const query = normalizeSearchQuery(text);
  const plan = React.useMemo(() => {
    if (!query) return null;
    const titleMatches = [];
    const paths = [];
    for (const note of notes) {
      if (String(note.title || note.name || '').toLowerCase().includes(query)) titleMatches.push(note);
      else paths.push(note.path);
    }
    return { text, paths, titleMatches };
  }, [notes, text, query, vaultPath]);
  const [result, setResult] = React.useState(null);
  const [attempt, setAttempt] = React.useState(0);
  const retry = React.useCallback(() => setAttempt((value) => value + 1), []);

  React.useEffect(() => {
    if (!plan?.paths.length) { setResult(null); return undefined; }
    const controller = new AbortController();
    const { signal } = controller;
    async function matchBodies() {
      const paths = new Set(plan.titleMatches.map((note) => note.path));
      try {
        for (let i = 0; i < plan.paths.length; i += SEARCH_BATCH_SIZE) {
          const batch = plan.paths.slice(i, i + SEARCH_BATCH_SIZE);
          const value = await callRpc('searchNotes', { query: plan.text, paths: batch }, signal);
          if (signal.aborted) return;
          if (!Array.isArray(value?.matches)) throw new Error('Invalid search response');
          for (const path of value.matches) paths.add(path);
        }
        const found = notes.filter((note) => paths.has(note.path));
        setResult({ plan, attempt, found });
      } catch {
        if (!signal.aborted) setResult({ plan, attempt, error: true });
      }
    }
    matchBodies();
    return () => controller.abort();
  }, [plan, attempt]);

  if (!plan) return { notes, query, pending: false, error: false, retry };
  const current = result?.plan === plan && result.attempt === attempt ? result : null;
  return {
    notes: current?.found ?? plan.titleMatches,
    query, pending: plan.paths.length > 0 && !current, error: current?.error === true, retry,
  };
}

export { useNoteSearch };
