/** Host sidebar integration: workspace, new-session button, and session draft targets. */
import { getService, readWorkspaces } from '../deepseek/api.js';

const rowSelector = '[role="treeitem"][data-row-key^="workspace:"], [role="treeitem"][data-row-key^="session:"]';
const newSessionSlotSelector = '[data-slot="sidebar.session.action"], [data-slot-children="sidebar.session.action"], [data-islands-part~="new-session"], [data-islands-part~="new-session-row"]';
const activeAttribute = 'data-dsh-memo-drop';

function services() {
  const conversation = getService('conversation');
  return {
    sessions: getService('sessions'),
    ui: getService('uiWorkspace'),
    input: conversation?.input,
    conversation,
  };
}

function hostReady(sessions, ui, input) {
  return typeof sessions?.create === 'function' && typeof sessions?.binding === 'function'
    && typeof sessions?.retain === 'function'
    && typeof ui?.openSession === 'function' && typeof input?.requestDraftInitialization === 'function';
}

function attachmentCapable(conversation, input) {
  return typeof conversation?.createDrafts === 'function' && typeof input?.for === 'function';
}

function workspaceForSession(sessionId, items, sessions) {
  const listed = items.find(item => Array.isArray(item.sessionIds) && item.sessionIds.includes(sessionId));
  if (listed) return listed;
  let summary = null;
  try {
    summary = sessions?.list?.getSnapshot?.()?.byId?.[sessionId] || null;
  } catch {
    summary = null;
  }
  const cwd = typeof summary?.cwd === 'string' ? summary.cwd : '';
  return cwd ? items.find(item => item.path === cwd) || null : null;
}

function newSessionLabel() {
  try {
    const label = getService('locale')?.bind?.('sidebar')?.('session.new.label');
    return typeof label === 'string' ? label : '';
  } catch {
    return '';
  }
}

function isNewSessionButton(button) {
  const label = button?.getAttribute?.('aria-label');
  return Boolean(label && (label === '新建会话' || label === 'New session' || label === newSessionLabel()));
}

function newSessionButton(target) {
  const direct = target?.closest?.('button');
  if (direct) return isNewSessionButton(direct) ? direct : null;
  const slot = target?.closest?.(newSessionSlotSelector);
  if (!slot) return null;
  if (slot.matches?.('button')) return slot;
  const buttons = slot.querySelectorAll?.('button');
  if (buttons) {
    const found = Array.from(buttons).find(isNewSessionButton);
    if (found) return found;
  }
  return slot.querySelector?.('button') || null;
}

/** Prefer the main-view Session's Workspace, then the selected/recent Workspace, then the default one. */
function resolveNewSessionWorkspace(button) {
  const snapshot = readWorkspaces();
  const items = snapshot.items;
  if (items.length === 0) return null;
  const sessions = services().sessions;
  let sessionList = null;
  try {
    sessionList = sessions?.list?.getSnapshot?.() || null;
  } catch {
    sessionList = null;
  }
  // Match DSH's own New Session rule: the main-view Session's Workspace first.
  const mainViewId = sessionList?.byId
    ? Object.values(sessionList.byId).find(row => (row?.retainedBy?.mainView ?? 0) > 0)?.id
    : undefined;
  const mainWorkspace = mainViewId ? workspaceForSession(mainViewId, items, sessions) : null;
  if (mainWorkspace) return mainWorkspace;
  const doc = button?.ownerDocument || (typeof globalThis.document !== 'undefined' ? globalThis.document : null);
  const selectedRow = doc?.querySelector?.('[role="treeitem"][data-row-key^="session:"][aria-selected="true"]');
  const selectedKey = selectedRow?.getAttribute?.('data-row-key') || '';
  const selectedId = selectedKey.startsWith('session:') ? selectedKey.slice('session:'.length) : '';
  const selected = selectedId ? workspaceForSession(selectedId, items, sessions) : null;
  if (selected) return selected;
  const byId = sessionList?.byId;
  if (byId) {
    let recent = null;
    let best = Number.NEGATIVE_INFINITY;
    for (const item of items) {
      let latest = Number.NEGATIVE_INFINITY;
      for (const id of item.sessionIds || []) {
        const time = Number(byId[id]?.updatedAt);
        if (Number.isFinite(time)) latest = Math.max(latest, time);
      }
      if (latest === Number.NEGATIVE_INFINITY) {
        const created = Date.parse(item.createdAt);
        if (Number.isFinite(created)) latest = created;
      }
      if (recent === null || latest > best) {
        recent = item;
        best = latest;
      }
    }
    if (recent) return recent;
  }
  return items.find(item => item.workspaceId === snapshot.primaryId) || items[0] || null;
}

/**
 * Resolve a DSH sidebar drop target.
 * @param {EventTarget | null} target - drag event target inside the DSH page.
 * @returns {{
 *   row: Element,
 *   kind: 'workspace' | 'session' | 'new',
 *   workspaceId: string,
 *   sessionId: string | null,
 * } | null}
 */
export function hostDropTarget(target) {
  const row = target?.closest?.(rowSelector);
  if (row && row.closest?.('[role="tree"]')) {
    const key = row.getAttribute?.('data-row-key') || '';
    const { sessions, ui, input } = services();
    if (!hostReady(sessions, ui, input)) return null;
    const items = readWorkspaces().items;
    if (key.startsWith('workspace:')) {
      const id = key.slice('workspace:'.length);
      const workspace = items.find(item => item.workspaceId === id);
      return workspace ? { row, kind: 'workspace', workspaceId: workspace.workspaceId, sessionId: null } : null;
    }
    if (key.startsWith('session:')) {
      const sessionId = key.slice('session:'.length);
      if (!sessionId) return null;
      const workspace = workspaceForSession(sessionId, items, sessions);
      return { row, kind: 'session', workspaceId: workspace?.workspaceId || '', sessionId };
    }
    return null;
  }
  const button = newSessionButton(target);
  if (!button) return null;
  const { sessions, ui, input } = services();
  if (!hostReady(sessions, ui, input)) return null;
  const workspace = resolveNewSessionWorkspace(button);
  return workspace ? { row: button, kind: 'new', workspaceId: workspace.workspaceId, sessionId: null } : null;
}

export function markHostDropTarget(row, active) {
  if (active) row?.setAttribute(activeAttribute, '');
  else row?.removeAttribute(activeAttribute);
}

function releaseDrafts(conversation, drafts) {
  if (!Array.isArray(drafts) || drafts.length === 0) return;
  if (typeof conversation?.releaseDraftAttachments === 'function') {
    conversation.releaseDraftAttachments(drafts);
    return;
  }
  for (const draft of drafts) conversation?.releaseDraftAttachment?.(draft?.id);
}

function applyPrompt(input, binding, prompt, whenDraftExists) {
  if (typeof prompt !== 'string' || prompt.trim() === '') return;
  if (input.requestDraftInitialization(binding, { prompt, whenDraftExists }) === 'blocked') {
    throw new Error('send.unavailable');
  }
}

function addDraftFile(conversation, input, binding, sessionId, file) {
  if (!attachmentCapable(conversation, input)) throw new Error('send.attachmentUnavailable');
  const facade = input && typeof input.for === 'function' ? input.for(binding.ctx) : null;
  if (!facade || typeof facade.addAttachments !== 'function') throw new Error('send.attachmentUnavailable');
  const drafts = conversation.createDrafts(sessionId, [file], false);
  let accepted = false;
  try {
    accepted = Array.isArray(drafts) && drafts.length === 1 && facade.addAttachments(drafts.map(draft => draft.id));
  } catch {
    accepted = false;
  }
  if (!accepted) {
    releaseDrafts(conversation, drafts);
    throw new Error('send.attachmentUnavailable');
  }
}

/**
 * Create an independent new Session in a Workspace and prepare its draft.
 * @param {string} workspaceId - target DSH Workspace id.
 * @param {string} prompt - text to place in the draft; ignored when a file is supplied.
 * @param {File | null} [file] - optional Markdown attachment.
 * @returns {Promise<string>} the new Session id.
 */
export async function createWorkspaceDraft(workspaceId, prompt, file = null) {
  const { sessions, ui, input, conversation } = services();
  if (!workspaceId) throw new Error('send.noWorkspace');
  if ((!prompt || prompt.trim() === '') && !file) throw new Error('send.empty');
  if (!hostReady(sessions, ui, input)) throw new Error('send.unavailable');
  if (file && !attachmentCapable(conversation, input)) throw new Error('send.attachmentUnavailable');
  const sessionId = await sessions.create({ workspaceId });
  // Keep the target alive as a draft, not as the main view: it may not be selected yet.
  const reference = sessions.retain(sessionId, { source: 'draft' });
  try {
    const binding = sessions.binding(sessionId);
    if (!binding) throw new Error('send.unavailable');
    if (file) addDraftFile(conversation, input, binding, sessionId, file);
    else applyPrompt(input, binding, prompt, 'keep');
    ui.openSession(sessionId);
    return sessionId;
  } finally {
    reference?.release?.();
  }
}

/**
 * Open an existing Session and add text or a Markdown attachment to its draft.
 * A supplied file is added alone; otherwise non-empty text is appended so
 * existing draft text is never lost.
 * @param {string} sessionId - target Session id.
 * @param {string} prompt - full text to append; ignored when a file is supplied.
 * @param {File | null} [file] - optional Markdown attachment.
 * @returns {Promise<string>} the target Session id.
 */
export async function appendSessionDraft(sessionId, prompt, file = null) {
  const { sessions, ui, input, conversation } = services();
  if (!sessionId) throw new Error('send.sessionUnavailable');
  if ((!prompt || prompt.trim() === '') && !file) throw new Error('send.empty');
  if (!hostReady(sessions, ui, input)) throw new Error('send.sessionUnavailable');
  if (file && !attachmentCapable(conversation, input)) throw new Error('send.attachmentUnavailable');
  const reference = sessions.retain(sessionId, { source: 'draft' });
  try {
    const binding = sessions.binding(sessionId);
    if (!binding) throw new Error('send.sessionUnavailable');
    if (file) addDraftFile(conversation, input, binding, sessionId, file);
    else applyPrompt(input, binding, prompt, 'append');
    ui.openSession(sessionId);
    return sessionId;
  } finally {
    reference?.release?.();
  }
}
