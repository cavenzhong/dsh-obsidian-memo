import { React } from '../react.js';

export function usePanelLayout({ workspaces, pinned, setFixedLayout, contentLocked, panelRef, onNewNote }) {
  const layout = workspaces.zen ? 'zen' : pinned ? 'fixed' : workspaces.pinActive ? 'split' : 'memo';
  const [zenCaptureOpen, setZenCaptureOpen] = React.useState(false);
  const showZenCapture = workspaces.zen && contentLocked && zenCaptureOpen;
  const focusCapture = () => panelRef.current?.querySelector('.SN_captureTitle')?.focus();
  React.useLayoutEffect(() => {
    if (showZenCapture) focusCapture();
  }, [showZenCapture]);
  React.useEffect(() => {
    if (!contentLocked || !workspaces.zen) setZenCaptureOpen(false);
  }, [contentLocked, workspaces.zen]);

  function selectLayout(next) {
    if (layout !== next && workspaces.selectLayout(next)) setFixedLayout(next === 'fixed');
  }

  function createInZen() {
    if (!contentLocked) onNewNote(workspaces.captureTarget);
    else if (showZenCapture) focusCapture();
    else setZenCaptureOpen(true);
  }

  return { layout, selectLayout, createInZen, showZenCapture };
}
