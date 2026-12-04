import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import {
  CURRENCY_LABEL,
  formatCents,
  formatMoney,
  toCents,
} from "../../../lib/moneyUtils";
import {
  formatWalletDateTime,
  getTransactionConfig,
} from "../../../lib/walletLabels";
import "../../wallet/wallet.css";

const SIGNS = { in: "+", out: "-", internal: "" };

// في محفظة المنصة السحب مباشر من الأدمن (مش طلب لازم يتراجع)، فبنغيّر اسمه عن اللي عند الأونر
const PLATFORM_OVERRIDES = {
  withdrawal: {
    label: "سحب من رصيد المنصة",
    note: "",
    direction: "out",
    icon: ArrowUpRight,
  },
};

function getConfig(type) {
  return PLATFORM_OVERRIDES[type] ?? getTransactionConfig(type);
}

// سجل حركات محفظة المنصة. كل المبالغ موجبة في الجدول والاتجاه بيتحدد من النوع.
// للسحب بنعرض اسم الأدمن اللي عمله وملاحظته.
export default function PlatformTransactionsList({
  transactions,
  hasMore,
  loadingMore,
  moreError,
  onLoadMore,
  emptyState = null,
  loadMoreClassName = "dash-btn dash-btn-secondary",
}) {
  if (transactions.length === 0) {
    return emptyState ?? <p className="wallet-row-meta">لا توجد حركات بعد.</p>;
  }

  return (
    <>
      <ul className="wallet-list">
        {transactions.map((transaction) => {
          const config = getConfig(transaction.type);
          const Icon = config.icon;
          const isWithdrawal = transaction.type === "withdrawal";

          return (
            <li key={transaction.id} className="wallet-row">
              <span className={`wallet-row-icon is-${config.direction}`}>
                <Icon size={18} aria-hidden="true" />
              </span>

              <div className="wallet-row-main">
                <strong>{config.label}</strong>

                <span className="wallet-row-meta">
                  <span dir="ltr">
                    {formatWalletDateTime(transaction.created_at)}
                  </span>
                  {transaction.booking_id ? (
                    <>
                      {" · "}
                      <Link to="/admin/bookings" className="wallet-link">
                        حجز #{transaction.booking_id}
                      </Link>
                    </>
                  ) : null}
                </span>

                {isWithdrawal ? (
                  <span className="wallet-row-meta">
                    بواسطة: {transaction.performer_name || "أدمن"}
                  </span>
                ) : null}

                {isWithdrawal && transaction.note ? (
                  <span className="wallet-row-meta">
                    ملاحظة: {transaction.note}
                  </span>
                ) : null}

                {isWithdrawal && transaction.balance_after != null ? (
                  <span className="wallet-row-meta">
                    الرصيد بعد السحب:{" "}
                    <span dir="ltr">
                      {formatMoney(transaction.balance_after)} {CURRENCY_LABEL}
                    </span>
                  </span>
                ) : null}
              </div>

              <span className={`wallet-amount is-${config.direction}`} dir="ltr">
                {SIGNS[config.direction]}
                {formatCents(Math.abs(toCents(transaction.amount) ?? 0))}{" "}
                <small>{CURRENCY_LABEL}</small>
              </span>
            </li>
          );
        })}
      </ul>

      {moreError ? (
        <p className="wallet-notice is-danger" role="alert">
          {moreError}
        </p>
      ) : null}

      {hasMore ? (
        <div className="wallet-more">
          <button
            type="button"
            className={loadMoreClassName}
            onClick={onLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? "جاري التحميل..." : "تحميل المزيد"}
          </button>
        </div>
      ) : null}
    </>
  );
}
