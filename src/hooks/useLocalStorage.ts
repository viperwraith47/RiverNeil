import { useEffect, useState } from "react";

const PREFIX = "riverneil:";

export function useLocalStorage<T>(key: string, initialValue: T) {
  const storageKey = `${PREFIX}${key}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      // storage full/unavailable — keep in-memory state
    }
  }, [storageKey, value]);

  return [value, setValue] as const;
}
