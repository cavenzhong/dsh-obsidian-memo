/** 快速记录输入、草稿与附件预览；对象 URL 和提交锁由此持有。 */
import { NOTE_TITLE_DISPLAY_MAX } from '../../shared/note-rules.js';
import { sanitizeTitleText } from '../../shared/title.js';
import { sanitizeNoteFileName } from '../../shared/filename.js';
import { EMPTY_DRAFT, clearSubmittedDraft, readCaptureDraft, storeCaptureDraft } from './draft.js';
import { captureFiles, compressCaptureImage, readCaptureImage } from './images.js';
import { captureFileDrag, captureRefocusField, focusCaptureOnTab } from './keyboard.js';
import { ActionIcon, CloseIcon, RefreshIcon } from '../components/icons.js';
import { CAPTURE_LIMIT_TEXT } from '../constants.js';
import { DropActions } from '../drag/drop-actions.js';
import { React, h } from '../react.js';
import { makeError } from '../utils.js';

const nativeFieldSizing = globalThis.CSS?.supports?.('field-sizing', 'content');

function resizeCaptureField(field, minHeight = 0) {
  if (!field) return;
  field.style.height = 'auto';
  const border = (field.offsetHeight - field.clientHeight) || 0;
  field.style.height = Math.max(minHeight, field.scrollHeight + border) + 'px';
}

function layoutCaptureFields(form, fields, title, body, checkInlineHint) {
  const scrollTop = fields?.scrollTop;
  const view = title?.ownerDocument?.defaultView;
  if (form && view && checkInlineHint) {
    // 始终在「提示同行」的宽度下试排，不能用移到底行后腾出来的宽度反推。
    form.setAttribute('data-inline-hint', '');
    const height = title.style.height;
    title.style.height = view.getComputedStyle(title).lineHeight;
    const fits = title.clientWidth > 0 && title.scrollWidth <= title.clientWidth && title.scrollHeight <= title.clientHeight;
    form.toggleAttribute('data-inline-hint', fits);
    title.style.height = height;
  } else if (form && view) {
    form.removeAttribute('data-inline-hint');
  }
  if (!nativeFieldSizing) {
    resizeCaptureField(title);
    resizeCaptureField(body, 68);
  }
  if (scrollTop) fields.scrollTop = scrollTop;
}

function captureTitleError(title, titleMode) {
  if (!title.trim()) return null;
  return !titleMode || titleMode === 'filename' ? sanitizeNoteFileName(title).error
    : sanitizeTitleText(title) ? null : 'empty';
}

function CaptureComposer(props) {
  const {
    t, onCreate, onCreated, onError, enabled, zen = false, imageCompression, titleMode, dragNote, dropAction,
    onDragHover, onArchiveDrop, onDeleteDrop, onDeepSeekDrop,
    showBackTop, onBackTop, captureWorkspace,
  } = props;
  const [draft, setDraft] = React.useState(readCaptureDraft);
  const { title, body } = draft;
  const titleError = captureTitleError(title, titleMode);
  const bodyTitle = Boolean(titleMode && titleMode !== 'filename');
  const titleWarning = titleError ? (titleError === 'too-long' ? 'capture.titleTooLong' : bodyTitle ? 'capture.titleRequired' : 'capture.titleInvalid')
    : bodyTitle && title.length > NOTE_TITLE_DISPLAY_MAX && Array.from(sanitizeTitleText(title)).length > NOTE_TITLE_DISPLAY_MAX
      ? 'capture.titleDisplayLimit' : null;
  const draftRef = React.useRef(draft);
  const [bodyOpen, setBodyOpen] = React.useState(() => body !== '');
  const checkInlineHint = Boolean(title && !bodyOpen && !titleWarning);
  const focusBodyRef = React.useRef(false);
  const [images, setImages] = React.useState([]);
  const [expanded, setExpanded] = React.useState(false);
  const [preview, setPreview] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const titleRef = React.useRef(null), bodyRef = React.useRef(null), fieldsRef = React.useRef(null), fileRef = React.useRef(null), dockRef = React.useRef(null), formRef = React.useRef(null), dragDepthRef = React.useRef(0);
  const imagesRef = React.useRef([]), busyRef = React.useRef(false), aliveRef = React.useRef(true), previewTimer = React.useRef(null), refocusRef = React.useRef(null);
  React.useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      clearTimeout(previewTimer.current);
      imagesRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, []);
  React.useEffect(() => {
    if (enabled || busy) return;
    clearTimeout(previewTimer.current);
    imagesRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    imagesRef.current = [];
    setImages([]); setPreview(null); setExpanded(false);
  }, [enabled, busy]);
  React.useLayoutEffect(() => {
    if (!enabled || dragNote) return;
    layoutCaptureFields(formRef.current, fieldsRef.current, titleRef.current, bodyRef.current, checkInlineHint);
  }, [enabled, dragNote, title, body, bodyOpen, checkInlineHint, captureWorkspace, images.length, t]);
  React.useLayoutEffect(() => {
    if (!enabled || dragNote || !bodyOpen) return;
    if (bodyRef.current && focusBodyRef.current) {
      focusBodyRef.current = false;
      bodyRef.current.focus();
    }
  }, [enabled, dragNote, bodyOpen]);
  React.useEffect(() => {
    if (!enabled || dragNote || typeof document === 'undefined') return undefined;
    const onKeyDown = (event) => focusCaptureOnTab(event, {
      panel: dockRef.current?.closest('.SN_panel'), form: formRef.current, title: titleRef.current, busy: busyRef.current, zen,
    });
    // 捕获阶段先处理 Enter，避免卡片/按钮的处理器或默认点击抢先打开详情。
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [enabled, zen, dragNote]);
  React.useLayoutEffect(() => {
    const row = titleRef.current?.parentElement, form = formRef.current;
    if ((nativeFieldSizing && !checkInlineHint) || !row || dragNote || typeof ResizeObserver !== 'function') return undefined;
    let rowWidth = row.clientWidth, formWidth = form?.clientWidth;
    const observer = new ResizeObserver(() => {
      // 附件增删和窄栏都会改变文字列宽，即使表单总尺寸已到上限而不再变化。
      if (rowWidth === row.clientWidth && formWidth === form?.clientWidth) return;
      layoutCaptureFields(form, fieldsRef.current, titleRef.current, bodyRef.current, checkInlineHint);
      rowWidth = row.clientWidth;
      formWidth = form?.clientWidth;
    });
    observer.observe(row);
    if (form) observer.observe(form);
    return () => observer.disconnect();
  }, [enabled, dragNote, checkInlineHint]);
  React.useEffect(() => {
    if (busy) return;
    const field = refocusRef.current;
    if (field === null) return;
    refocusRef.current = null;
    const target = field === 'body' && bodyRef.current ? bodyRef.current : titleRef.current;
    if (target) target.focus();
  }, [busy]);
  React.useLayoutEffect(() => {
    const dock = dockRef.current, wall = dock && dock.parentElement;
    if (!dock || !wall) return undefined;
    const measure = () => {
      // 扣除浮岛的上下留白，让表单顶部不盖住工作空间栏。
      dock.style.setProperty('--sn-capture-max-height', Math.max(0, wall.clientHeight - 46) + 'px');
      wall.style.setProperty('--sn-capture-height', dock.offsetHeight + 'px');
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (observer) { observer.observe(dock); observer.observe(wall); }
    return () => { if (observer) observer.disconnect(); wall.style.removeProperty('--sn-capture-height'); };
  }, [enabled]);
  function changeDraft(field, value) {
    if (busyRef.current || draftRef.current[field] === value) return;
    const next = { ...draftRef.current, [field]: value };
    draftRef.current = next;
    // 在输入事件中写入，避免紧接着切换面板、卸载时丢失最后一次输入。
    storeCaptureDraft(next);
    setDraft(next);
  }
  function hidePreview() { clearTimeout(previewTimer.current); setPreview(null); }
  function previewImage(image) {
    hidePreview();
    previewTimer.current = setTimeout(() => { if (aliveRef.current) setPreview(image); }, 600);
  }
  function attach(files) {
    if (busyRef.current) return;
    const error = captureFiles(imagesRef.current.map((item) => item.file), files, imageCompression);
    if (error) { onError(makeError('bad-request', t(error, CAPTURE_LIMIT_TEXT))); return; }
    const added = Array.from(files || []).map((file) => ({ file, url: URL.createObjectURL(file) }));
    imagesRef.current = imagesRef.current.concat(added);
    setImages(imagesRef.current);
  }
  function remove(image) {
    if (busyRef.current) return;
    hidePreview();
    URL.revokeObjectURL(image.url);
    imagesRef.current = imagesRef.current.filter((item) => item !== image);
    setImages(imagesRef.current);
  }
  async function submit(event) {
    if (event) event.preventDefault();
    const submitted = draftRef.current;
    if (busyRef.current || !enabled || !submitted.title.trim() || captureTitleError(submitted.title, titleMode)) return;
    refocusRef.current = captureRefocusField(typeof document === 'undefined' ? null : document.activeElement, bodyRef.current);
    busyRef.current = true;
    setBusy(true);
    hidePreview();
    try {
      const inputError = captureFiles([], imagesRef.current.map((item) => item.file), imageCompression);
      if (inputError) throw makeError('bad-request', t(inputError, CAPTURE_LIMIT_TEXT));
      const encoded = [], processed = [];
      for (const item of imagesRef.current) {
        const file = await compressCaptureImage(item.file, imageCompression);
        if (!aliveRef.current) return;
        processed.push(file);
        const error = captureFiles([], processed, { enabled: false });
        if (error) throw makeError('too-large', t(error, CAPTURE_LIMIT_TEXT));
        encoded.push(await readCaptureImage(file));
      }
      if (!aliveRef.current) return;
      const result = await onCreate({ ...submitted, images: encoded });
      clearSubmittedDraft(submitted);
      if (!aliveRef.current) return;
      imagesRef.current.forEach((item) => URL.revokeObjectURL(item.url));
      imagesRef.current = [];
      refocusRef.current = 'title';
      draftRef.current = EMPTY_DRAFT;
      setDraft(EMPTY_DRAFT); setImages([]); setBodyOpen(false); setExpanded(false);
      onCreated(result);
    } catch (error) {
      if (aliveRef.current) onError(['capture.readFailed', 'capture.compressFailed'].includes(error.message) ? makeError('bad-request', t(error.message)) : error);
    } finally {
      busyRef.current = false;
      if (aliveRef.current) setBusy(false);
    }
  }
  function titleKeyDown(event) {
    if (event.isComposing || event.nativeEvent?.isComposing || event.keyCode === 229) return;
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      event.stopPropagation();
      if (!busyRef.current) {
        if (bodyOpen && bodyRef.current) bodyRef.current.focus();
        else { focusBodyRef.current = true; setBodyOpen(true); }
      }
    } else if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); submit(); }
  }
  if (!enabled) return null;
  return h('div', { className: 'SN_captureDock', ref: dockRef, 'data-card-dragging': dragNote ? 'true' : 'false', 'data-drop': dropAction || '', 'data-zen': zen ? 'true' : undefined },
    showBackTop && !dragNote ? h('button', { type: 'button', className: 'SN_backTop', title: t('panel.backToTop'), 'aria-label': t('panel.backToTop'), onClick: onBackTop }, h(ActionIcon, { kind: 'up', size: 17 })) : null,
    dragNote ? h(DropActions, {
      t, active: dropAction, onHover: onDragHover,
      onArchive: onArchiveDrop, onDelete: onDeleteDrop, onDeepSeek: onDeepSeekDrop,
    }) : null,
    h('form', {
      className: 'SN_capture', ref: formRef, 'data-body': bodyOpen ? 'true' : 'false', 'data-empty': !title && !bodyOpen ? 'true' : undefined, 'data-dragging': dragging ? 'true' : 'false',
      'aria-label': t('capture.label'), 'aria-busy': busy, onSubmit: submit,
      onBlur: (event) => {
        if (!event.currentTarget.contains(event.relatedTarget) && !draftRef.current.body) setBodyOpen(false);
      },
      onDragEnter: (event) => {
        if (!captureFileDrag(event)) return;
        event.preventDefault(); event.stopPropagation();
        dragDepthRef.current += 1;
        if (!busyRef.current) setDragging(true);
      },
      onDragOver: (event) => {
        if (!captureFileDrag(event)) return;
        event.preventDefault(); event.stopPropagation();
        event.dataTransfer.dropEffect = busyRef.current ? 'none' : 'copy';
      },
      onDragLeave: (event) => {
        if (!dragDepthRef.current) return;
        event.preventDefault(); event.stopPropagation();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (!dragDepthRef.current) setDragging(false);
      },
      onDrop: (event) => {
        if (!captureFileDrag(event)) return;
        event.preventDefault(); event.stopPropagation();
        dragDepthRef.current = 0; setDragging(false);
        if (busyRef.current) return;
        const files = Array.from(event.dataTransfer.files || []).filter((file) => file.type.startsWith('image/'));
        if (!files.length) { onError(makeError('bad-request', t('capture.imageType'))); return; }
        attach(files);
        const field = bodyOpen ? bodyRef.current : titleRef.current;
        if (field) field.focus();
      },
      onPaste: (event) => {
        const files = Array.from(event.clipboardData?.items || []).filter((item) => item.kind === 'file').map((item) => item.getAsFile()).filter(Boolean);
        if (!files.length) return;
        if (!event.clipboardData.getData('text/plain')) event.preventDefault();
        attach(files);
      },
      onKeyDown: (event) => {
        if (event.isComposing || event.nativeEvent?.isComposing || event.keyCode === 229) return;
        if (event.key === 'Escape') {
          event.preventDefault(); event.stopPropagation();
          if (!draftRef.current.body) setBodyOpen(false);
          if (typeof document !== 'undefined') document.activeElement?.blur();
          return;
        }
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); submit(); }
      },
    },
      h('div', {
        className: 'SN_captureAttach', 'data-images': images.length ? 'true' : 'false', 'data-expanded': expanded ? 'true' : 'false',
        onMouseEnter: () => setExpanded(true),
        onMouseLeave: (event) => { hidePreview(); if (!event.currentTarget.contains(document.activeElement)) setExpanded(false); },
        onFocus: () => setExpanded(true),
        onBlur: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) { hidePreview(); setExpanded(false); } },
      },
        h('button', { type: 'button', className: 'SN_captureAdd', disabled: busy, 'aria-label': t('capture.add'), title: t('capture.add'), onClick: () => fileRef.current && fileRef.current.click() },
          h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' }, h('path', { d: 'M12 5v14M5 12h14', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))),
        h('input', { type: 'file', hidden: true, multiple: true, accept: 'image/png,image/jpeg,image/gif,image/webp', ref: fileRef, disabled: busy,
          onChange: (event) => { attach(event.target.files); event.target.value = ''; } }),
        images.length ? h('div', { className: 'SN_captureStack', 'aria-label': t('capture.images', { count: images.length }) },
          images.map((image, index) => h('div', {
            key: image.url, className: 'SN_captureThumb', tabIndex: 0,
            onMouseEnter: () => previewImage(image), onMouseLeave: hidePreview,
            onFocus: () => previewImage(image), onBlur: hidePreview,
          },
            h('img', { src: image.url, alt: image.file.name || String(index + 1) }),
            h('button', { type: 'button', className: 'SN_captureRemove', disabled: busy, 'aria-label': t('capture.remove', { name: image.file.name || index + 1 }), onClick: () => remove(image) }, h(CloseIcon, null)),
          ))) : null,
        preview ? h('div', { className: 'SN_capturePreview', role: 'tooltip' }, h('img', { src: preview.url, alt: preview.file.name })) : null,
      ),
      h('div', { className: 'SN_captureFields', ref: fieldsRef },
        h('div', { className: 'SN_captureTitleRow' },
          h('textarea', { className: 'SN_captureTitle', ref: titleRef, rows: 1, value: title, disabled: busy, autoComplete: 'off',
            'aria-invalid': Boolean(titleError), 'aria-label': t(titleMode && titleMode !== 'filename' ? 'capture.titleBody' : 'capture.title'), placeholder: t('capture.placeholder'), onChange: (event) => changeDraft('title', event.target.value.replace(/[\r\n]+/g, ' ')), onKeyDown: titleKeyDown }),
        ),
        bodyOpen ? h('textarea', { className: 'SN_captureBody', ref: bodyRef, value: body, disabled: busy, 'aria-label': t('capture.body'), placeholder: t('capture.bodyPlaceholder'),
          onChange: (event) => {
            const next = event.target.value;
            changeDraft('body', next);
            // 正文删空后回到「只输入标题」的小状态；聚焦回标题，避免 textarea 卸载后焦点掉到 body。
            if (next === '' && !event.nativeEvent?.isComposing) {
              setBodyOpen(false);
              if (titleRef.current) titleRef.current.focus();
            }
          },
          onKeyDown: (event) => {
            if (event.isComposing || event.nativeEvent?.isComposing || event.keyCode === 229) return;
            if (event.key === 'Tab' && event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
              event.preventDefault(); event.stopPropagation();
              if (titleRef.current) titleRef.current.focus();
            } else if (event.key === 'Backspace' && !draftRef.current.body) {
              event.preventDefault(); event.stopPropagation(); setBodyOpen(false); titleRef.current?.focus();
            }
          } }) : null,
      ),
      h('button', { type: 'submit', className: 'SN_captureSend', disabled: busy || !title.trim() || Boolean(titleError), 'aria-label': t(busy ? 'capture.sending' : 'capture.send'), title: t('capture.shortcut') },
        busy ? h(RefreshIcon, { spinning: true }) : h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' }, h('path', { d: 'M12 18V6m-5 5 5-5 5 5', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }))),
      h('div', { className: 'SN_captureFooter' },
        captureWorkspace ? h('span', { className: 'SN_captureWorkspace', title: captureWorkspace }, t('workspace.captureTarget', { label: captureWorkspace })) : null,
        titleWarning ? h('span', { className: 'SN_captureWarning', role: 'status' }, t(titleWarning, { count: NOTE_TITLE_DISPLAY_MAX })) : null,
        bodyOpen ? h('span', { className: 'SN_captureSubmitHint' }, t('capture.submitHint'))
          : h('span', { className: 'SN_captureHint', 'aria-hidden': 'true' }, h('kbd', null, 'Tab'), t('capture.tab')),
      ),
      h('span', { className: 'SN_captureStatus', role: 'status', 'aria-live': 'polite' }, busy ? t('capture.sending') : images.length ? t('capture.images', { count: images.length }) : ''),
    ),
  );
}

export { CaptureComposer };
