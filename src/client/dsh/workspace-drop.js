/** Host sidebar integration, separate from the plugin's file-moving workspace tabs. */
import { getService, readWorkspaces } from '../deepseek/api.js';

const rowSelector = '[role="treeitem"][data-row-key^="workspace:"]';
const activeAttribute = 'data-dsh-memo-drop';

export function hostWorkspaceTarget(target) {
  const row = target?.closest?.(rowSelector);
  const key = row?.getAttribute('data-row-key');
  if (!key || !row.closest('[role="tree"]')) return null;
  const id = key.slice('workspace:'.length);
  const workspace = readWorkspaces().items.find(item => item.workspaceId === id);
  const { sessions, ui, input } = services();
  return workspace && typeof sessions?.create === 'function' && typeof sessions?.binding === 'function' &&
    typeof ui?.openSession === 'function' && typeof input?.requestDraftInitialization === 'function' ? { row, workspace } : null;
}

function services() {
  return { sessions: getService('sessions'), ui: getService('uiWorkspace'), input: getService('conversation')?.input };
}

export function markHostWorkspace(row, active) {
  if (active) row?.setAttribute(activeAttribute, '');
  else row?.removeAttribute(activeAttribute);
}

export async function createWorkspaceDraft(workspaceId, prompt) {
  const { sessions, ui, input } = services();
  if (!prompt.trim()) throw new Error('send.empty');
  // Unlike startSession/openWorkspace, an unnamed create does not reuse a blank with an existing draft.
  const sessionId = await sessions.create({ workspaceId });
  const reference = sessions.retain?.(sessionId, { source: 'mainView' });
  try {
    const binding = sessions.binding(sessionId);
    if (!binding || input.requestDraftInitialization(binding, { prompt, whenDraftExists: 'keep' }) === 'blocked') throw new Error('send.unavailable');
    ui.openSession(sessionId);
    return sessionId;
  } finally { reference?.release(); }
}
