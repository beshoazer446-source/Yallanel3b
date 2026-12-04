import { useCallback, useEffect, useState } from "react";
import { getPlatformErrorMessage } from "../../../lib/platformWalletErrors";
import {
  fetchPlatformEarnings,
  fetchPlatformTransactions,
} from "../../../services/platformWalletService";

// أنواع المعاملات لكل فلتر (null = الكل)
export const FILTER_TYPES = {
  all: null,
  fees: ["platform_fee"],
  refunds: ["platform_fee_refund"],
  withdrawals: ["withdrawal"],
};

function mergeById(current, incoming) {
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !seen.has(item.id))];
}

// كل بيانات صفحة أرباح المنصة: الملخص (حسب الشهر) + المعاملات (حسب الفلتر) + التحديث وتحميل المزيد
export default function usePlatformEarnings() {
  const [month, setMonth] = useState(""); // "" = الشهر الحالي، أو "YYYY-MM"
  const [filter, setFilter] = useState("all");
  const [reloadKey, setReloadKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // ---------- الملخص ----------
  const [earnings, setEarnings] = useState(null);
  const [loadedMonth, setLoadedMonth] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetchPlatformEarnings(month)
      .then((data) => {
        if (cancelled) return;
        setEarnings(data);
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getPlatformErrorMessage(err, "تعذر تحميل أرباح المنصة."));
      })
      .finally(() => {
        if (cancelled) return;
        setLoadedMonth(month);
        setRefreshing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [month, reloadKey]);

  // ---------- المعاملات ----------
  const walletId = earnings?.wallet_id ?? null;
  const txKey = walletId ? `${walletId}|${filter}` : null;

  const [items, setItems] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadedKey, setLoadedKey] = useState(null);
  const [txError, setTxError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");

  useEffect(() => {
    if (!walletId) return undefined;
    let cancelled = false;

    fetchPlatformTransactions(walletId, { types: FILTER_TYPES[filter] })
      .then((page) => {
        if (cancelled) return;
        setItems(page.items);
        setHasMore(page.hasMore);
        setTxError("");
        setMoreError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setTxError(getPlatformErrorMessage(err, "تعذر تحميل المعاملات."));
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(txKey);
      });

    return () => {
      cancelled = true;
    };
  }, [walletId, filter, txKey, reloadKey]);

  const loadedCount = items.length;

  const loadMore = useCallback(async () => {
    if (!walletId || loadingMore) return;
    setLoadingMore(true);
    setMoreError("");
    try {
      const page = await fetchPlatformTransactions(walletId, {
        types: FILTER_TYPES[filter],
        offset: loadedCount,
      });
      setItems((current) => mergeById(current, page.items));
      setHasMore(page.hasMore);
    } catch (err) {
      setMoreError(getPlatformErrorMessage(err, "تعذر تحميل المزيد."));
    } finally {
      setLoadingMore(false);
    }
  }, [walletId, filter, loadedCount, loadingMore]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setReloadKey((key) => key + 1);
  }, []);

  // ---------- الحالات ----------
  let status = "ready";
  if (earnings === null) status = error ? "error" : "loading";

  let txStatus = "idle";
  if (walletId) {
    if (loadedKey !== txKey) txStatus = "loading";
    else if (txError && items.length === 0) txStatus = "error";
    else txStatus = "ready";
  }

  return {
    status,
    error,
    earnings,
    month,
    setMonth,
    monthLoading: loadedMonth !== month,
    refreshing,
    refresh,
    filter,
    setFilter,
    txStatus,
    txError,
    transactions: items,
    hasMore,
    loadingMore,
    moreError,
    loadMore,
  };
}
