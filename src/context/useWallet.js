import { useContext } from "react";
import { WalletContext } from "./walletContext";

// رصيد محفظة اليوزر الحالي (مشترك بين الـ navbar وصفحة الحجز وصفحة /wallet)
export function useWallet() {
  return useContext(WalletContext);
}
