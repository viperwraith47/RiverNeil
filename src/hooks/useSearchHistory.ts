import { useCallback } from "react";
import { useLocalStorage } from "./useLocalStorage";

export interface SearchHistoryEntry {
  query: string;
  at: number;
}

const HISTORY_LIMIT = 8;

export function useSearchHistory() {
  const [history, setHistory] = useLocalStorage<SearchHistoryEntry[]>(
    "searchHistory",
    [],
  );

  const record = useCallback(
    (query: string) => {
      const trimmed = query.trim();
      if (!trimmed) return;
      setHistory((current) => {
        const rest = current.filter((entry) => entry.query !== trimmed);
        return [{ query: trimmed, at: Date.now() }, ...rest].slice(
          0,
          HISTORY_LIMIT,
        );
      });
    },
    [setHistory],
  );

  const clear = useCallback(() => {
    setHistory([]);
  }, [setHistory]);

  return { history, record, clear };
}
