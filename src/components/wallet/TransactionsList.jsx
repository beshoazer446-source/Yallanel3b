import { Link } from "react-router-dom";
import {
  CURRENCY_LABEL,
  formatCents,
  toCents,
} from "../../lib/moneyUtils";
import {
  formatWalletDateTime,
  getTransactionConfig,
} from "../../lib/walletLabels";
import "./wallet.css";

const SIGNS = { in: "+", out: "-", internal: "" };

// سجل معاملات المحفظة. مشترك بين اليوزر والأونر والأدمن.
// emptyState: عنصر React يتعرض لما مفيش معاملات (كل صفحة بتبعت شكلها)
// bookingLinkTo: رابط الحجوزات، أو دالة تُرجع رابطًا حسب رقم الحجز؛ لو null بنعرض "حجز #id" من غير رابط
// loadMoreClassName: كلاسات زرار "تحميل المزيد" عشان يمشي مع شكل كل صفحة
export default function TransactionsList({
  transactions,
  hasMore,
  loadingMore,
  moreError,
  onLoadMore,
  emptyState = null,
  bookingLinkTo = null,
  loadMoreClassName = "btn btn-outline",
}) {
  if (transactions.length === 0) {
    return (
      emptyState ?? <p className="wallet-row-meta">لا توجد معاملات بعد.</p>
    );
  }

  return (
    <>
      <ul className="wallet-list">
        {transactions.map((transaction) => {
          const config = getTransactionConfig(transaction.type);
          const Icon = config.icon;
          // الأنواع الجديدة مبالغها بإشارة (+/-)، فبنعرض القيمة المطلقة والاتجاه من الـ type
          const absoluteAmount = formatCents(
            Math.abs(toCents(transaction.amount) ?? 0),
          );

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
                      {bookingLinkTo ? (
                        <Link
                          to={
                            typeof bookingLinkTo === "function"
                              ? bookingLinkTo(transaction.booking_id)
                              : bookingLinkTo
                          }
                          className="wallet-link"
                        >
                          حجز #{transaction.booking_id}
                        </Link>
                      ) : (
                        <span>حجز #{transaction.booking_id}</span>
                      )}
                    </>
                  ) : null}
                </span>
                {config.note ? (
                  <span className="wallet-row-meta">{config.note}</span>
                ) : null}
              </div>

              <span className={`wallet-amount is-${config.direction}`} dir="ltr">
                {SIGNS[config.direction]}
                {absoluteAmount} <small>{CURRENCY_LABEL}</small>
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
