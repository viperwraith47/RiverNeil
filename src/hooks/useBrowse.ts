import { useCallback, useEffect, useRef, useState } from "react";
import { fetchBrowse } from "../api/youtube";
import { BROWSE_CATEGORIES } from "../lib/browse";
import type { BrowseRow } from "../lib/types";

export interface UseBrowseResult {
  rows: BrowseRow[];
  loading: boolean;
  errors: Record<string, string>;
  retry: () => void;
}

export function useBrowse(): UseBrowseResult {
  const [rows, setRows] = useState<BrowseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    setErrors({});

    const results = await Promise.all(
      BROWSE_CATEGORIES.map(
        async (
          category,
        ): Promise<{ slug: string; row?: BrowseRow; error?: string }> => {
          try {
            const row = await fetchBrowse(category.slug);
            return { slug: category.slug, row };
          } catch (reason) {
            return {
              slug: category.slug,
              error:
                reason instanceof Error ? reason.message : "Browse failed.",
            };
          }
        },
      ),
    );
    if (!mountedRef.current) return;

    const nextRows: BrowseRow[] = [];
    const nextErrors: Record<string, string> = {};
    for (const result of results) {
      if (result.error) {
        nextErrors[result.slug] = result.error;
      } else if (result.row) {
        nextRows.push(result.row);
      }
    }

    setRows(nextRows);
    setErrors(nextErrors);
    setLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void load();
    return () => {
      mountedRef.current = false;
    };
  }, [load]);

  const retry = useCallback(() => {
    void load();
  }, [load]);

  return { rows, loading, errors, retry };
}
