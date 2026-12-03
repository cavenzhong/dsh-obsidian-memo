/** 阅读/编辑抽屉视图，接收草稿、布局和操作回调。 */
import { formatDiagnostic } from '../i18n/diagnostics.js';
import { ChevronIcon, CloseIcon, PinIcon } from '../components/icons.js';
import { Fragment, React, h } from '../react.js';
import { NoteBlock, NoteComment } from './blocks.js';
import { DrawerActions } from './drawer-actions.js';
import { DEFAULT_NOTE_COLOR } from '../styles/tokens.js';
import { modelSelectionKey } from '../../shared/ai-model.js';
import { formatTime } from '../utils.js';
import { emojiLabel } from '../wall/model.js';
import { useEditorPosition } from './use-editor-position.js';
import { useListShortcuts } from './list-shortcuts.js';
import { useTaskReorder } from './use-task-reorder.js';

function NoteDrawer(props) {
  const {
    t, drawer, editing, bodyDraft, saving, drawerWidth, resizing, titleDraft, onTitleChange, titleMode, pinned,
    inline, zen, onTogglePinned, drawerActions, commentsLayout, commentsActions, onClose, onRetry, onStartEdit,
    onBodyChange, onSave, onCancelEdit, onResizeStart, onResizeReset, onToggleTask, taskBusy,
    editPositionRef, onEditPositionChange, onReorderTask,
  } = props;
  const editFromTitle = React.useRef(false);
  const listShortcuts = useListShortcuts({ editing, path: drawer.path, saving });
  const editorPosition = useEditorPosition({ editing, path: drawer.path, editPositionRef, onEditPositionChange, onBodySelection: listShortcuts.refresh });
  const bodyField = editorPosition.fieldProps('body', !editFromTitle.current, onBodyChange);
  const drawerStyle = zen ? { width: '100%', minWidth: 0, maxWidth: 'none', flex: '1 1 auto' }
    : typeof drawerWidth === 'number' && Number.isFinite(drawerWidth)
    ? {
      width: drawerWidth + 'px',
      minWidth: 'min(320px,100%)',
      maxWidth: pinned ? 'min(960px,100%)' : 'min(960px,80%)',
    }
    : pinned
      // 锁定态没拖过宽：默认 34%，但不超过「面板宽 - 260」（且至少 320）。
      ? {
        width: '34%',
        minWidth: 'min(320px,100%)',
        maxWidth: 'max(320px, min(960px, calc(100% - 260px)))',
      }
      : undefined;
  const summary = drawer.summary || {};
  const full = drawer.full || null;
  const source = full || summary;
  const title = source.title || source.name || '';
  const tag = source.tag || null;
  const updated = source.mtime ? t('drawer.updated', { time: formatTime(source.mtime) }) : '';
  const blocks = full && Array.isArray(full.blocks) ? full.blocks : [];
  const comments = full && Array.isArray(full.comments) ? full.comments : [];
  const canEdit = Boolean(full);

  const taskDrag = useTaskReorder({ path: drawer.path, body: full?.body, bodyLineOffset: full?.bodyLineOffset || 0, editing, busy: taskBusy || saving || drawer.loading, onReorderTask, t });

  const noteModel = drawerActions && drawerActions.noteModel ? drawerActions.noteModel : null;
  const noteModelKey = modelSelectionKey(noteModel);
  const [aiModelChoice, setAiModelChoice] = React.useState(noteModelKey);
  React.useEffect(() => { setAiModelChoice(noteModelKey); }, [drawer.path, noteModelKey]);

  function handleBodyDoubleClick(event) {
    if (!canEdit) return;
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    // 双击按钮 / 空白边缘不算（§7.3）。
    if (target.closest('button')) return;
    const inText = target.closest('.SN_blockP, .SN_blockH, .SN_blockLi, .SN_blockQuote, .SN_blockCode, .SN_commentCard');
    if (!inText && blocks.length > 0) return;
    editFromTitle.current = false;
    onStartEdit();
  }

  const bodyNode = h('div', {
    className: 'SN_noteDrawerBody',
    onDoubleClick: handleBodyDoubleClick,
    ...taskDrag.scrollProps,
  },
    drawer.loading && !full ? h('div', { className: 'SN_noteViewHint' }, t('drawer.loading')) : null,
    drawer.error
      ? h('div', { className: 'SN_noteViewError' },
        h('span', null, formatDiagnostic(t, drawer.error)),
        h('button', { type: 'button', className: 'SN_textBtn', onClick: onRetry }, t('drawer.retry')),
      )
      : null,
    !drawer.loading && !drawer.error && blocks.length === 0
      ? h('p', { className: 'SN_noteViewEmpty' }, t('drawer.editHint'))
      : null,
    blocks.map((block, index) => h(NoteBlock, { key: index, block: block, path: drawer.path, onToggleTask, taskBusy, taskDrag: taskDrag.blockProps(block), t })),
  );

  // 折叠只隐藏评论列表；预设始终可见，生成中禁用按钮而不替换它们。
  const emojiButtons = drawerActions && Array.isArray(drawerActions.emojis) ? drawerActions.emojis : [];
  const commentPending = Boolean(drawerActions?.pending);
  const commentEmojiRow = drawerActions
    ? h('div', { className: 'SN_commentEmojiRow', role: 'group', 'aria-label': t('card.aiComment') },
      commentPending
        ? h('span', { className: 'SN_pending', role: 'status' },
          h('span', { className: 'SN_pendingDot', 'aria-hidden': 'true' }),
          t(drawerActions.pending.textKey || 'card.pending', { name: drawerActions.pending.name }),
        )
        : null,
      emojiButtons.length === 0
        ? (!commentPending ? h('span', { className: 'SN_aiEmpty' }, t('card.noPresets')) : null)
        : [
          h('span', { key: 'hint', className: 'SN_commentAIHint', 'aria-hidden': 'true' }, t('card.aiComment')),
          ...emojiButtons.map((emoji) => h('button', {
            key: emoji.id || emoji.emoji,
            type: 'button',
            className: 'SN_aiBtn',
            disabled: commentPending,
            'aria-label': emojiLabel(emoji) || emoji.emoji || t('card.aiComment'),
            onClick: (event) => {
              event.stopPropagation();
              drawerActions.onComment(emoji);
            },
          },
            h('span', { className: 'SN_aiEmoji', 'aria-hidden': 'true' }, emoji.emoji || '✨'),
            h('span', { className: 'SN_aiLabel', 'aria-hidden': 'true' }, emoji.label || emoji.emoji || ''),
          )),
        ],
    )
    : null;
  const aiModelState = drawerActions && drawerActions.aiModels ? drawerActions.aiModels : null;
  const aiModelOptions = aiModelState && Array.isArray(aiModelState.models) ? aiModelState.models : [];
  const aiModelLoading = Boolean(aiModelState && aiModelState.loading);
  const modelKnown = aiModelOptions.some((model) => modelSelectionKey(model) === noteModelKey);
  const followModelLabel = drawerActions && drawerActions.defaultModelLabel
    ? t('card.aiModelFollow', { label: drawerActions.defaultModelLabel })
    : (aiModelState && aiModelState.default && aiModelState.default.label
      ? t('card.aiModelFollow', { label: aiModelState.default.label })
      : t('card.aiModelDefault'));
  const commentModelRow = drawerActions && emojiButtons.length > 0 && (aiModelOptions.length > 0 || aiModelLoading)
    ? h('div', { className: 'SN_commentModelRow' },
      h('span', { className: 'SN_commentModelLabel' }, t('card.aiModel')),
      h('select', {
        className: 'SN_commentModelSelect',
        value: aiModelChoice,
        disabled: commentPending || aiModelLoading,
        'aria-label': t('card.aiModel'),
        title: t('card.aiModelHint'),
        onChange: (event) => {
          const key = event.target.value;
          setAiModelChoice(key);
          const model = key === '' ? null
            : aiModelOptions.find((item) => modelSelectionKey(item) === key) || (key === noteModelKey ? noteModel : null);
          if (typeof drawerActions.onNoteModelChange === 'function') drawerActions.onNoteModelChange(model);
        },
      },
        h('option', { value: '' }, followModelLabel),
        aiModelOptions.map((model) => h('option', {
          key: modelSelectionKey(model),
          value: modelSelectionKey(model),
        }, model.label || `${model.provider} / ${model.model}`)),
        noteModel && !modelKnown ? h('option', { value: noteModelKey }, `${noteModel.provider} / ${noteModel.model}`) : null))
    : null;
  // 评论区固定底部：标题行可折叠；顶边可上下拖动调整高度（双击恢复默认）；编辑态隐藏。
  // 暂无评论时强制折叠；有评论后才恢复用户保存的折叠/拉高状态。
  const hasComments = comments.length > 0;
  const collapsed = !hasComments || Boolean(commentsLayout && commentsLayout.commentsCollapsed);
  const resizingComments = Boolean(commentsLayout && commentsLayout.resizingComments);
  const commentsHeight = commentsLayout && typeof commentsLayout.commentsHeight === 'number'
    && Number.isFinite(commentsLayout.commentsHeight) ? commentsLayout.commentsHeight : null;
  const commentsStyle = commentsHeight === null || collapsed
    ? undefined
    : { height: commentsHeight + 'px', maxHeight: 'min(72%, calc(100% - 260px))' };
  const commentsLabel = comments.length > 0 ? t('drawer.commentsCount', { count: comments.length }) : t('drawer.comments');
  const commentsToggle = h('button', {
    type: 'button',
    className: 'SN_commentToggle',
    disabled: !hasComments,
    'aria-expanded': collapsed ? 'false' : 'true',
    'aria-controls': 'SN_noteDrawerCommentsBody',
    title: !hasComments ? t('drawer.noComments') : collapsed ? t('drawer.commentsExpand') : t('drawer.commentsCollapse'),
    onClick: (event) => {
      event.stopPropagation();
      if (!hasComments) return;
      if (commentsLayout && typeof commentsLayout.onToggle === 'function') commentsLayout.onToggle();
    },
  },
    h(ChevronIcon, { collapsed: collapsed }),
    h('span', { className: 'SN_noteViewSection' }, commentsLabel),
  );
  const commentHeadChildren = [commentsToggle, commentEmojiRow];
  if (commentModelRow) commentHeadChildren.push(commentModelRow);
  const commentsNode = h('section', {
    className: 'SN_noteDrawerComments',
    'aria-label': commentsLabel,
    'data-collapsed': collapsed ? 'true' : 'false',
    'data-resizing': resizingComments ? 'true' : 'false',
    style: commentsStyle,
  },
    h('div', {
      className: 'SN_noteDrawerCommentsHandle',
      role: 'separator',
      'aria-orientation': 'horizontal',
      'aria-label': t('drawer.commentsResize'),
      'aria-hidden': collapsed || undefined,
      title: t('drawer.commentsResize'),
      'data-disabled': collapsed ? 'true' : 'false',
      'data-resizing': resizingComments ? 'true' : 'false',
      onPointerDown: collapsed ? undefined : commentsLayout?.onResizeStart,
      onDoubleClick: collapsed ? undefined : commentsLayout?.onResizeReset,
    }),
    h('div', { className: 'SN_noteDrawerCommentsHead' }, ...commentHeadChildren),
    collapsed
      ? null
      : h('div', { className: 'SN_noteDrawerCommentsBody', id: 'SN_noteDrawerCommentsBody' },
        comments.length === 0
          ? h('p', { className: 'SN_noteViewHint SN_commentEmpty' }, t('drawer.noComments'))
          : comments.map((comment, index) => h(NoteComment, {
            key: index,
            comment: comment,
            deleting: Boolean(commentsActions && commentsActions.deletingIndex === index),
            deleteLabel: t('drawer.commentDelete'),
            onDelete: commentsActions && typeof commentsActions.onDelete === 'function'
              ? () => commentsActions.onDelete(index, comment) : undefined,
          })),
      ),
  );

  const actionsNode = drawerActions ? h(DrawerActions, {
    key: drawer.path, actions: drawerActions, canEdit: canEdit && !taskBusy && !saving, t,
    onEdit: () => { editFromTitle.current = false; onStartEdit(); },
  }) : null;
  const headNode = h('div', { className: 'SN_noteDrawerHead' },
    h('div', { className: 'SN_noteDrawerHeadMain' },
      editing
        ? h('div', { className: 'SN_titleEditorFit', 'data-title': titleDraft },
          h('textarea', {
            className: 'SN_titleEditor',
            value: titleDraft,
            rows: 1,
            wrap: 'soft',
            spellCheck: false,
            placeholder: drawer.isNew ? t('workspace.newNote') : undefined,
            disabled: saving,
            'aria-label': titleMode === 'filename' ? t('drawer.titleAria') : t('drawer.titleAriaBody'),
            ...editorPosition.fieldProps('title', editFromTitle.current, (value) => onTitleChange(value.replace(/[\r\n]+/g, ' '))),
            onKeyDown: (event) => {
              // 标题是一行数据，允许视觉折行但不输入换行。
              if (event.key === 'Enter' && !event.isComposing && !event.nativeEvent?.isComposing && event.keyCode !== 229) {
                event.preventDefault();
              }
            },
          }),
        )
        : h('h2', {
          className: 'SN_noteDrawerTitle',
          title: title,
          onDoubleClick: canEdit ? () => {
            editFromTitle.current = true;
            onStartEdit();
          } : undefined,
        }, title),
      editing && !drawer.isNew && titleMode && titleMode !== 'filename'
        ? h('p', { className: 'SN_noteDrawerTitleHint' }, t(titleDraft.trim() === ''
          ? 'drawer.titleEmptyHint'
          : titleMode === 'heading' ? 'drawer.titleFromBodyHeading' : 'drawer.titleFromBodyFirstLine'))
        : null,
      h('div', { className: 'SN_noteDrawerMeta' },
        tag ? h('span', { className: 'SN_noteDrawerTag', title: tag }, tag) : null,
        updated ? h('span', null, updated) : null,
      ),
    ),
    h('div', { className: 'SN_noteDrawerHeadActions' },
      // 关闭按钮在上、固定按钮在下，操作列纵排以释放标题宽度。
      pinned
        ? null
        : h('button', {
          type: 'button',
          className: 'SN_iconBtn',
          onClick: onClose,
          'aria-label': t('drawer.close'),
          title: t('drawer.close'),
        }, h(CloseIcon, null)),
      // 锁定态不渲染关闭按钮（只留锁定/解锁）；Esc 仍可关。
      !props.zen ? h('button', {
        type: 'button',
        className: 'SN_iconBtn',
        'data-active': pinned ? 'true' : 'false',
        'aria-pressed': pinned ? 'true' : 'false',
        'aria-label': pinned ? t('drawer.unlock') : t('drawer.lock'),
        title: pinned ? t('drawer.unlock') : t('drawer.lock'),
        onClick: onTogglePinned,
      }, h(PinIcon, { pinned: pinned })) : null,
    ),
  );
  const drawerNode = h('aside', {
    className: 'SN_noteDrawer',
    'data-pinned': pinned ? 'true' : 'false',
    // DSH 0.2.2-rc.2 起 macOS 只对 data-window-drag[-controls] 内的控件自动 no-drag；
    // 抽屉盖在顶栏的拖动行上，必须显式排除自己的可见矩形，否则头部按钮会变成拖窗口。
    'data-window-drag-exclude': '',
    role: 'dialog',
    'aria-label': t('drawer.aria'),
    style: {
      ...drawerStyle,
      '--sn-card-bg': (props.paper && props.paper.light) || source.color || DEFAULT_NOTE_COLOR,
      '--sn-card-bg-dark': (props.paper && props.paper.dark) || source.darkColor || source.color || DEFAULT_NOTE_COLOR,
    },
  },
    h('div', {
      className: 'SN_noteDrawerHandle',
      role: 'separator',
      'aria-orientation': 'vertical',
      'aria-label': t('drawer.resize'),
      title: t('drawer.resize'),
      'data-resizing': resizing ? 'true' : 'false',
      onPointerDown: onResizeStart,
      onDoubleClick: onResizeReset,
    }),
    editing
      ? h(Fragment, null,
        h('div', { className: 'SN_noteEditContent', ...editorPosition.contentProps },
          headNode,
          h('textarea', {
            className: 'SN_noteEditor',
            value: bodyDraft,
            spellCheck: false,
            disabled: saving,
            'aria-label': t('drawer.bodyAria'),
            ...bodyField,
            ...listShortcuts.fieldProps((result) => editorPosition.applyBodyChange(result, onBodyChange)),
            onBlur(event) { listShortcuts.reset(); bodyField.onBlur(event); },
          }),
        ),
        h('div', { className: 'SN_noteEditBar' },
          h('div', { className: 'SN_noteEditHints' },
            h('span', { className: 'SN_noteEditHint' }, t(saving ? 'drawer.saving' : listShortcuts.hintKey))),
          h('div', { className: 'SN_noteEditActions' },
            h('button', {
              type: 'button',
              className: 'SN_ghostBtn',
              disabled: saving,
              onClick: onCancelEdit,
            }, t('drawer.cancel')),
            h('button', {
              type: 'button',
              className: 'SN_primaryBtn',
              disabled: saving,
              onClick: onSave,
            }, saving ? t('drawer.saving') : t('drawer.save')),
          ),
        ),
      )
      : h(Fragment, null, headNode, actionsNode, bodyNode, commentsNode),
  );

  if (inline) return drawerNode;
  return h('div', { className: 'SN_noteDrawerLayer' }, drawerNode);
}

export { NoteDrawer };
