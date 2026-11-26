/** 阅读模式的 Markdown 块、任务与评论渲染。 */
import { ActionIcon } from '../components/icons.js';
import { NoteImage } from '../images/components.js';
import { h } from '../react.js';
import { commentHead } from '../wall/model.js';

function NoteBlock(props) {
  const block = props.block || {};
  const indentStyle = block.indent > 0 ? { marginInlineStart: Math.min(block.indent, 48) * 8 + 'px' } : undefined;
  const text = typeof block.text === 'string' ? block.text : '';
  const row = props.taskDrag?.row;
  const handle = props.taskDrag?.handle;
  const grip = handle ? h('button', { ...handle, 'data-list-bullet': block.kind === 'li' && typeof block.checked !== 'boolean' ? '' : undefined }, '⋮') : null;
  if (block.kind === 'h') return h('h4', { className: 'SN_blockH', ...row }, text);
  if (block.kind === 'hr') return h('hr', { className: 'SN_blockHr', ...row });
  if (block.kind === 'image') return h(NoteImage, { path: props.path, source: block.source, alt: block.alt, wiki: block.wiki, t: props.t, dimmed: row?.['data-list-dragging'] });
  if (block.kind === 'li') {
    if (typeof block.checked === 'boolean') {
      const ordered = typeof block.marker === 'string';
      return h('div', { className: 'SN_blockLi SN_blockTask' + (ordered ? ' SN_blockOrdered' : ''), style: indentStyle, ...row },
        grip,
        ordered ? h('span', { className: 'SN_listNumber' }, block.marker) : null,
        h('button', {
          draggable: handle?.draggable, onDragStart: handle?.onDragStart, onDragEnd: handle?.onDragEnd,
          type: 'button',
          className: 'SN_taskCheck',
          role: 'checkbox',
          'aria-checked': block.checked,
          disabled: props.taskBusy,
          'data-checked': block.checked ? 'true' : 'false',
          'aria-label': props.t?.(block.checked ? 'drawer.taskUncheck' : 'drawer.taskCheck'),
          onClick: () => props.onToggleTask(block.sourceLine, !block.checked),
        }, h('span', { className: 'SN_taskCheckIcon', 'aria-hidden': 'true' }, block.checked ? '✓' : '')),
        h('span', { className: 'SN_taskText' }, text),
      );
    }
    if (typeof block.marker === 'string') return h('div', { className: 'SN_blockLi SN_blockOrdered', style: indentStyle, ...row },
      h('span', { className: 'SN_listNumber' }, block.marker), h('span', { className: 'SN_listText' }, text));
    return h('div', { className: 'SN_blockLi', style: indentStyle, ...row }, grip, text);
  }
  if (block.kind === 'quote') return h('blockquote', { className: 'SN_blockQuote', ...row }, text);
  if (block.kind === 'code') return h('pre', { className: 'SN_blockCode', ...row }, text);
  return h('p', { className: 'SN_blockP', ...row }, text);
}

function NoteComment(props) {
  const comment = props.comment || {};
  const head = commentHead(comment);
  const deleteLabel = props.deleteLabel;
  return h('div', { className: 'SN_commentCard' },
    h('div', { className: 'SN_commentCardHead' },
      h('span', { className: 'SN_commentCardLabel' }, head),
      comment.time ? h('span', { className: 'SN_commentCardTime' }, comment.time) : null,
      typeof props.onDelete === 'function'
        ? h('button', {
          type: 'button',
          className: 'SN_commentCardDelete',
          title: deleteLabel,
          'aria-label': deleteLabel,
          disabled: Boolean(props.deleting),
          onClick: (event) => {
            event.stopPropagation();
            props.onDelete();
          },
        }, h(ActionIcon, { kind: 'delete', size: 12 }))
        : null,
    ),
    h('div', { className: 'SN_commentCardBody' }, comment.text || ''),
  );
}

export { NoteBlock, NoteComment };
