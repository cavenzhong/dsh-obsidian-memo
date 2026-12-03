/** 当前便签模型的浏览器偏好；读取模型目录由设置页负责。 */
import { React } from '../react.js';
import { readNoteModel, writeNoteModel } from './note-models.js';

function useAiModelSelection({ notePath, vaultPath }) {
  const [revision, setRevision] = React.useState(0);
  const noteModel = React.useMemo(() => readNoteModel(vaultPath, notePath), [vaultPath, notePath, revision]);
  const noteModelFor = (note) => readNoteModel(vaultPath, note?.path);
  function onNoteModelChange(model) {
    writeNoteModel(vaultPath, notePath, model);
    setRevision((value) => value + 1);
  }
  return { noteModelFor, noteModel, onNoteModelChange };
}

export { useAiModelSelection };
