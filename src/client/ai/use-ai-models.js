/** 模型目录按需加载；同一次挂载复用成功结果，失败后重新打开可重试。 */
import { React } from '../react.js';

function useAiModels({ request, enabled = true } = {}) {
  const [state, setState] = React.useState({ loading: false, models: [], default: null, error: null });
  const requestRef = React.useRef(request);
  const resultRef = React.useRef(null);
  requestRef.current = request;

  React.useEffect(() => {
    if (!enabled || typeof requestRef.current !== 'function') return;
    let active = true;
    if (!resultRef.current) {
      const call = requestRef.current;
      setState((current) => ({ ...current, loading: true, error: null }));
      resultRef.current = Promise.resolve().then(() => call('aiModels', {})).then((value) => ({
        loading: false, models: Array.isArray(value?.models) ? value.models : [], default: value?.default || null, error: null,
      })).catch((error) => {
        resultRef.current = null;
        return { loading: false, models: [], default: null, error: error?.message || String(error) };
      });
    }
    resultRef.current.then((result) => { if (active) setState(result); });
    return () => { active = false; };
  }, [enabled]);

  return state;
}

export { useAiModels };
