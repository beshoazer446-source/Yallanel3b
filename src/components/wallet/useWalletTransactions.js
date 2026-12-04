import { useCallback, useEffect, useState } from "react";
import { getWalletErrorMessage } from "../../lib/walletErrors";
import { fetchTransactions } from "../../services/walletService";

function mergeById(current, incoming) {
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !seen.has(item.id))];
}

// سجل معاملات محفظة معيّنة (walletId) مع "تحميل المزيد" (20 في المرة) وإعادة تحميل
export default function useWalletTransactions(walletId) {
  const [items, setItems] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadedFor, setLoadedFor] = useState(null); // آخر walletId خلص تحميله
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");

  useEffect(() => {
    if (!walletId) return undefined;
    let cancelled = false;

    fetchTransactions(walletId)
      .then((page) => {
        if (cancelled) return;
        setItems(page.items);
        setHasMore(page.hasMore);
        setError("");
        setMoreError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getWalletErrorMessage(err, "تعذر تحميل سجل المعاملات."));
      })
      .finally(() => {
        if (!cancelled) setLoadedFor(walletId);
      });

    return () => {
      cancelled = true;
    };
  }, [walletId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const loadedCount = items.length;

  const loadMore = useCallback(async () => {
    if (!walletId || loadingMore) return;
    setLoadingMore(true);
    setMoreError("");
    try {
      const page = await fetchTransactions(walletId, loadedCount);
      setItems((current) => mergeById(current, page.items));
      setHasMore(page.hasMore);
    } catch (err) {
      setMoreError(getWalletErrorMessage(err, "تعذر تحميل المزيد."));
    } finally {
      setLoadingMore(false);
    }
  }, [walletId, loadingMore, loadedCount]);

  // idle = مفيش محفظة نحمّل لها | loading | ready | error
  let status = "idle";
  if (walletId) {
    if (loadedFor !== walletId) status = "loading";
    else if (error && items.length === 0) status = "error";
    else status = "ready";
  }

  return {
    status,
    error,
    transactions: items,
    hasMore,
    loadingMore,
    moreError,
    loadMore,
    reload,
  };
}
