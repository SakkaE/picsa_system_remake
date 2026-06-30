import { useState, useEffect, useCallback } from 'react';

export function useUrlSyncState<T>(key: string, defaultValue: T, validValues?: T[]): [T, (val: T) => void] {
  const getInitial = (): T => {
    const params = new URLSearchParams(window.location.search);
    const val = params.get(key);
    if (val !== null) {
      if (validValues && !validValues.includes(val as T)) {
        return defaultValue;
      }
      return val as T;
    }
    return defaultValue;
  };

  const [state, setState] = useState<T>(getInitial);

  const updateState = useCallback((newVal: T) => {
    setState(newVal);
    const params = new URLSearchParams(window.location.search);
    params.set(key, String(newVal));
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.pushState({}, '', newUrl);
  }, [key]);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const val = params.get(key);
      if (val !== null && validValues && validValues.includes(val as T)) {
        setState(val as T);
      } else if (val !== null) {
        setState(defaultValue);
      } else {
        setState(defaultValue);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [key, defaultValue, validValues]);

  return [state, updateState];
}