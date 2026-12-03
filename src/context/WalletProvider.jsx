import { useCallback, useEffect, useMemo, useState } from "react";
import { toCents } from "../lib/moneyUtils";
import { getWalletErrorMessage } from "../lib/walletErrors";
import { fetchMyWallet } from "../services/userWalletService";
import { useAuth } from "./useAuth";
import { WalletContext } from "./walletContext";

// بيحمّل رصيد اليوزر العادي مرة واحدة ويشاركه مع كل الصفحات.
// الأونر والأدمن مش بيتحمّل لهم حاجة هنا (محافظهم ليها صفحاتها).
export function WalletProvider({ children }) {
  const { user, profile } = useAuth();
  const userId = user?.id ?? null;
  const enabled = Boolean(userId) && profile?.role === "user";

  const [wallet, setWallet] = useState(null);
  const [loadedFor, setLoadedFor] = useState(null); // آخر userId خلص تحميله
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;

    fetchMyWallet(userId)
      .then((data) => {
        if (cancelled) return;
        setWallet(data);
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getWalletErrorMessage(err, "تعذر تحميل رصيد المحفظة."));
      })
      .finally(() => {
        if (cancelled) return;
        setLoadedFor(userId);
        setRefreshing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, userId, reloadKey]);

  // نتأكد إن المحفظة اللي في الـ state بتاعة اليوزر الحالي
  const current = wallet && wallet.user_id === userId ? wallet : null;

  let status = "idle";
  if (enabled) {
    if (loadedFor !== userId) status = "loading";
    else if (error && !current) status = "error";
    else status = "ready";
  }

  const refresh = useCallback(() => {
    setRefreshing(true);
    setReloadKey((key) => key + 1);
  }, []);

  const value = useMemo(
    () => ({
      enabled,
      status,
      walletId: current?.id ?? null,
      // مفيش صف محفظة = رصيد صفر
      balanceCents: toCents(current?.available_balance) ?? 0,
      error,
      refreshing,
      refresh,
    }),
    [enabled, status, current, error, refreshing, refresh],
  );

  return (
    <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
  );
}
