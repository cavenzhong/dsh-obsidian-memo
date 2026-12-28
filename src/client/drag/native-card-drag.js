export const NOTE_DRAG_TYPE = 'application/x-dsh-memo';

export function startNativeCardDrag(event, note, start) {
  const source = event.currentTarget;
  const rect = source?.getBoundingClientRect();
  const point = { x: event.clientX, y: event.clientY, width: rect?.width, height: rect?.height,
    offsetX: rect ? event.clientX - rect.left : 0, offsetY: rect ? event.clientY - rect.top : 0 };
  if (start(note, point, source, { metaKey: Boolean(event.metaKey), altKey: Boolean(event.altKey) }) === false) { event.preventDefault(); return; }
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData(NOTE_DRAG_TYPE, note.path);
  const doc = source?.ownerDocument;
  if (doc?.body && event.dataTransfer.setDragImage) {
    const image = doc.createElement('canvas');
    image.width = image.height = 1;
    image.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none';
    doc.body.appendChild(image);
    event.dataTransfer.setDragImage(image, 0, 0);
    setTimeout(() => image.remove(), 0);
  }
}
