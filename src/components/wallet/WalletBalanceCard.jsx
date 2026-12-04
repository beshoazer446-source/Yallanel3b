import { RefreshCw, Wallet } from "lucide-react";
import { CURRENCY_LABEL, formatCents } from "../../lib/moneyUtils";

// كارت الرصيد الحالي في صفحة محفظة اليوزر
export default function WalletBalanceCard({
  status,
  balanceCents,
  refreshing,
  onRefresh,
}) {
  let valueContent = "...";
  if (status === "ready") {
    valueContent = (
      <>
        {formatCents(balanceCents)} <small>{CURRENCY_LABEL}</small>
      </>
    );
  } else if (status === "error") {
    valueContent = "—";
  }

  return (
    <section className="uw-card uw-balance-card" aria-label="رصيد المحفظة">
      <div className="uw-balance-top">
        <span className="uw-balance-icon">
          <Wallet size={22} aria-hidden="true" />
        </span>
        <span className="uw-balance-label">رصيدك الحالي</span>
        <button
          type="button"
          className="uw-icon-btn"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label="تحديث الرصيد"
          title="تحديث"
        >
          <RefreshCw
            size={17}
            aria-hidden="true"
            className={refreshing ? "wallet-spin" : undefined}
          />
        </button>
      </div>

      <p className="uw-balance-value" dir="ltr">
        {valueContent}
      </p>

      <p className="uw-balance-hint">
        رصيد المحفظة بتدفع منه عربون حجوزاتك، ومينفعش يتسحب. ولو لغيت حجز مؤكد
        في الميعاد المسموح، عربونه بيرجع هنا.
      </p>
    </section>
  );
}
