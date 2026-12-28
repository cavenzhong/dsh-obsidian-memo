import { formatTemplateMoment } from '../../shared/datetime.js';

export function defaultMergeTitle(t, date = new Date()) {
  return t('capture.mergeDefaultTitle', { time: formatTemplateMoment(date, 'YYYY-MM-DD HH-mm-ss') });
}

export function mergeNotes({ notes, request, title, targetDir, t }) {
  return request('mergeNotes', { title: title.trim() || defaultMergeTitle(t),
    paths: notes.map(note => note.path), targetDir, language: t('ui.locale'), untitled: t('capture.mergeUntitled') });
}
