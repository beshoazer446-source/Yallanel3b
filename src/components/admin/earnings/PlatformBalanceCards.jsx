import { Banknote, Clock, TrendingUp, Wallet } from "lucide-react";
import { CURRENCY_LABEL, formatMoney } from "../../../lib/moneyUtils";
import StatCard from "../../dashboard/ui/StatCard";

// كروت رصيد المنصة. الأرقام جاية من get_platform_earnings كنصوص (formatMoney بيتعامل معاها).
export default function PlatformBalanceCards({ earnings, monthLoading }) {
  return (
    <div className="platform-balances">
      <StatCard
        icon={Wallet}
        label="الرصيد الكلي"
        value={formatMoney(earnings.available_balance)}
        unit={CURRENCY_LABEL}
        hint="إجمالي رصيد المنصة"
      />
      <StatCard
        icon={Clock}
        label="قيد الانتظار"
        value={formatMoney(earnings.held_commissions)}
        unit={CURRENCY_LABEL}
        hint="عمولات حجوزات لسه ما خلصتش"
      />
      <StatCard
        icon={Banknote}
        label="المتاح للسحب"
        value={formatMoney(earnings.withdrawable_balance)}
        unit={CURRENCY_LABEL}
        hint="الرصيد الكلي ناقص قيد الانتظار"
      />
      <StatCard
        icon={TrendingUp}
        label="صافي عمولات الشهر"
        value={monthLoading ? "..." : formatMoney(earnings.month_net)}
        unit={monthLoading ? undefined : CURRENCY_LABEL}
        hint={
          monthLoading
            ? "جاري التحميل..."
            : `${earnings.month} · عمولات ${formatMoney(earnings.month_commissions)} − استرجاعات ${formatMoney(earnings.month_refunds)}`
        }
      />
    </div>
  );
}
