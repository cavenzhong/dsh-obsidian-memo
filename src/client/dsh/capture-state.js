/** 从 DSH 对话发起的便签捕获：入口开关与待处理内容（跨面板/会话共享）。 */
import { React } from '../react.js';

const DSH_CAPTURE_ENABLED_KEY = 'dsh-sticky-notes.dshCapture.v1';

const listeners = new Set();
const enabledListeners = new Set();

let enabledCache = null;
const pending = [];
let captureSeq = 0;

function storage() {
  try {
    return globalThis.window && globalThis.window.localStorage ? globalThis.window.localStorage : null;
  } catch (error) {
    return null;
  }
}

/** 默认打开；存储不可用或内容异常时也按打开处理。 */
function readDshCaptureEnabled() {
  if (enabledCache !== null) return enabledCache;
  const store = storage();
  let value = true;
  try {
    value = !store || store.getItem(DSH_CAPTURE_ENABLED_KEY) !== 'off';
  } catch (error) {
    value = true;
  }
  enabledCache = value;
  return value;
}

/** 只记录在浏览器；切换后入口立即显示或隐藏，不写仓库与 Host 配置。 */
function writeDshCaptureEnabled(value) {
  const next = value !== false;
  enabledCache = next;
  try {
    const store = storage();
    if (store) store.setItem(DSH_CAPTURE_ENABLED_KEY, next ? 'on' : 'off');
  } catch (error) {
    // 存储不可用时仍在当前页面生效。
  }
  enabledListeners.forEach((listener) => listener(next));
}

function subscribeDshCaptureEnabled(listener) {
  enabledListeners.add(listener);
  return () => enabledListeners.delete(listener);
}

function useDshCaptureEnabled() {
  const [value, setValue] = React.useState(readDshCaptureEnabled);
  React.useEffect(() => {
    setValue(readDshCaptureEnabled());
    return subscribeDshCaptureEnabled(setValue);
  }, []);
  return value;
}

function queueDshCapture(capture) {
  if (!capture || typeof capture !== 'object') return null;
  captureSeq += 1;
  const item = { ...capture, id: captureSeq };
  pending.push(item);
  if (pending.length === 1) listeners.forEach((listener) => listener());
  return item;
}

function getDshCaptureRequest() {
  return pending[0] || null;
}

function clearDshCapture(id = pending[0]?.id) {
  if (!pending.length || pending[0].id !== id) return;
  pending.shift();
  listeners.forEach((listener) => listener());
}

function subscribeDshCapture(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function useDshCaptureRequest() {
  const [value, setValue] = React.useState(getDshCaptureRequest);
  React.useEffect(() => {
    setValue(getDshCaptureRequest());
    return subscribeDshCapture(() => setValue(getDshCaptureRequest()));
  }, []);
  return value;
}

export {
  DSH_CAPTURE_ENABLED_KEY, readDshCaptureEnabled, writeDshCaptureEnabled, subscribeDshCaptureEnabled,
  useDshCaptureEnabled, queueDshCapture, getDshCaptureRequest, clearDshCapture, subscribeDshCapture,
  useDshCaptureRequest,
};
