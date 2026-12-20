import { useCallback, useEffect, useRef, useState } from 'react';

/** Basit veri çekme kancası: { data, loading, error, reload } */
export default function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: undefined, loading: true, error: null });
  const reqId = useRef(0);

  const run = useCallback(() => {
    const id = ++reqId.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve()
      .then(fn)
      .then(
        (data) => id === reqId.current && setState({ data, loading: false, error: null }),
        (error) => id === reqId.current && setState((s) => ({ ...s, loading: false, error }))
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { ...state, reload: run };
}
