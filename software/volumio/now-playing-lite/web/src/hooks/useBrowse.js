import { useEffect, useState } from "react";
import { getBrowse } from "../lib/volumio.js";

function extractItems(data) {
  const lists = data?.navigation?.lists;
  if (!Array.isArray(lists)) return [];
  return lists.flatMap((list) => (Array.isArray(list?.items) ? list.items : []));
}

export function useBrowse(uri) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
      .catch((err) => {
        if (!alive) return;
        setError(err);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [uri]);

  return { items, loading, error };
}
