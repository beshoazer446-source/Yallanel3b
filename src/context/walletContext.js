import { createContext } from "react";

// القيم الافتراضية بتمنع أي كراش لو كومبوننت استخدم useWallet برا الـ WalletProvider
export const WalletContext = createContext({
  enabled: false, // true لليوزر العادي بس
  status: "idle", // idle | loading | ready | error
  walletId: null,
  balanceCents: 0,
  error: "",
  refreshing: false,
  refresh: () => {},
});
