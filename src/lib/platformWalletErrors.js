import { getWalletErrorMessage } from "./walletErrors";

// أخطاء صفحة أرباح المنصة (get_platform_earnings / admin_withdraw_platform).
// أي خطأ مش هنا بيروح لـ getWalletErrorMessage العام.
const PLATFORM_ERRORS = [
  ["amount exceeds withdrawable balance", "المبلغ أكبر من المتاح للسحب."],
  ["invalid amount", "المبلغ غير صحيح."],
  ["super_admin only", "هذه العملية متاحة للسوبر أدمن فقط."],
  ["platform_wallet_missing", "محفظة المنصة غير موجودة. تواصل مع الدعم الفني."],
];

export function getPlatformErrorMessage(error, fallback) {
  const message = String(error?.message ?? error ?? "").toLowerCase();
  const match = PLATFORM_ERRORS.find(([key]) => message.includes(key));
  return match ? match[1] : getWalletErrorMessage(error, fallback);
}
