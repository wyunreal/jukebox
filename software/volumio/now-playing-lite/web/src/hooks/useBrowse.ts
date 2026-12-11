import { useEffect, useState } from "react";
import { getBrowse } from "../lib/volumio";
import type { BrowseItem, BrowseResponse } from "../lib/types";

function extractItems(data: BrowseResponse): BrowseItem[] {
  const lists = data?.navigation?.lists;
  if (!Array.isArray(lists)) return [];
  return lists.flatMap((list) => (Array.isArray(list?.items) ? list.items : []));
}

export function useBrowse(uri: string): {
  items: BrowseItem[];
  loading: boolean;
  error: Error | null;
} {
  const [items, setItems] = useState<BrowseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setItems([]);
    getBrowse(uri)
      .then((data) => {
        if (!alive) return;
        setItems(extractItems(data));
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(err as Error);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [uri]);

  return { items, loading, error };
}
