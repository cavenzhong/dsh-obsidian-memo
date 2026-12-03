/** 读取 DSH 的模型目录；只用于 AI 评论的默认/单便签模型选择。 */
import { React } from '../react.js';

function useAiModels({ request, enabled = true } = {}) {
  const [state, setState] = React.useState({ loading: false, models: [], default: null, error: null });
  const requestRef = React.useRef(request);
  const mountedRef = React.useRef(true);
  const startedRef = React.useRef(false);
  requestRef.current = request;

  React.useEffect(() => () => { mountedRef.current = false; }, []);
  React.useEffect(() => {
    if (!enabled || startedRef.current) return;
    const call = requestRef.current;
    if (typeof call !== 'function') return;
    startedRef.current = true;
    setState((current) => ({ ...current, loading: true, error: null }));
    Promise.resolve()
      .then(() => call('aiModels', {}))
      .then((value) => {
        if (!mountedRef.current) return;
        setState({
          loading: false,
          models: value && Array.isArray(value.models) ? value.models : [],
          default: value && value.default && typeof value.default === 'object' ? value.default : null,
          error: null,
        });
      })
      .catch((error) => {
        if (!mountedRef.current) return;
        setState({ loading: false, models: [], default: null, error: error && error.message ? error.message : String(error) });
      });
  }, [enabled]);

  return state;
}

export { useAiModels };
