import {
  Banknote,
  CircleAlert,
  CircleCheck,
  Receipt,
  RefreshCw,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import PlatformBalanceCards from "../../components/admin/earnings/PlatformBalanceCards";
import PlatformTransactionsList from "../../components/admin/earnings/PlatformTransactionsList";
import PlatformWithdrawModal from "../../components/admin/earnings/PlatformWithdrawModal";
import usePlatformEarnings from "../../components/admin/earnings/usePlatformEarnings";
import "../../components/admin/earnings/platform-earnings.css";
import EmptyState from "../../components/dashboard/ui/EmptyState";
import ErrorState from "../../components/dashboard/ui/ErrorState";
import PageHeader from "../../components/dashboard/ui/PageHeader";
import Skeleton from "../../components/dashboard/ui/Skeleton";
import "../../components/wallet/wallet.css";
import { CURRENCY_LABEL, toCents } from "../../lib/moneyUtils";

const FILTER_TABS = [
  { id: "all", label: "كل الحركات" },
  { id: "fees", label: "العمولات" },
  { id: "refunds", label: "استرجاع العمولات" },
  { id: "withdrawals", label: "السحوبات" },
];

const EMPTY_DESCRIPTIONS = {
  all: "أول حجز مؤكد هيضيف عمولة المنصة هنا.",
  fees: "مفيش عمولات متسجّلة لحد دلوقتي.",
  refunds: "مفيش عمولات اتسترجعت لحد دلوقتي.",
  withdrawals: "مفيش سحوبات من رصيد المنصة لحد دلوقتي.",
};

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function EarningsSkeleton() {
  return (
    <>
      <div className="platform-balances">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} height={130} />
        ))}
      </div>
      <Skeleton height={44} width="60%" />
      <div style={{ display: "grid", gap: 10 }}>
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} height={56} />
        ))}
      </div>
    </>
  );
}

export default function AdminEarningsPage() {
  const platform = usePlatformEarnings();
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [currentMonth] = useState(getCurrentMonth);

  useEffect(() => {
    if (!successMessage) return undefined;
    const timer = setTimeout(() => setSuccessMessage(""), 8000);
    return () => clearTimeout(timer);
  }, [successMessage]);

  // الحد الأقصى للسحب = المتاح للسحب (مش الرصيد الكلي)
  const withdrawableCents = toCents(platform.earnings?.withdrawable_balance) ?? 0;
  const canWithdraw = platform.status === "ready" && withdrawableCents > 0;

  function handleWithdrawSuccess(amountText) {
    setWithdrawOpen(false);
    platform.setFilter("withdrawals");
    setSuccessMessage(`تم سحب ${amountText} ${CURRENCY_LABEL} من رصيد المنصة.`);
    platform.refresh();
  }

  let transactionsBody;
  if (platform.txStatus === "loading" || platform.txStatus === "idle") {
    transactionsBody = (
      <div style={{ display: "grid", gap: 10, padding: 16 }}>
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} height={56} />
        ))}
      </div>
    );
  } else if (platform.txStatus === "error") {
    transactionsBody = (
      <ErrorState
        title="تعذر تحميل الحركات"
        message={platform.txError}
        onRetry={platform.refresh}
        retrying={platform.refreshing}
      />
    );
  } else {
    transactionsBody = (
      <PlatformTransactionsList
        transactions={platform.transactions}
        hasMore={platform.hasMore}
        loadingMore={platform.loadingMore}
        moreError={platform.moreError}
        onLoadMore={platform.loadMore}
        emptyState={
          <EmptyState
            icon={Receipt}
            title="لا توجد حركات"
            description={EMPTY_DESCRIPTIONS[platform.filter]}
          />
        }
        loadMoreClassName="dash-btn dash-btn-secondary"
      />
    );
  }

  let body;
  if (platform.status === "loading") {
    body = <EarningsSkeleton />;
  } else if (platform.status === "error") {
    body = (
      <ErrorState
        title="تعذر تحميل أرباح المنصة"
        message={platform.error}
        onRetry={platform.refresh}
        retrying={platform.refreshing}
      />
    );
  } else {
    body = (
      <>
        {successMessage ? (
          <div className="wallet-notice is-success" role="status">
            <CircleCheck size={18} aria-hidden="true" />
            <span>{successMessage}</span>
            <button
              type="button"
              className="dash-icon-btn"
              onClick={() => setSuccessMessage("")}
              aria-label="إغلاق التنبيه"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {platform.error ? (
          <div className="wallet-notice is-danger" role="alert">
            <CircleAlert size={18} aria-hidden="true" />
            <span>{platform.error}</span>
          </div>
        ) : null}

        <PlatformBalanceCards
          earnings={platform.earnings}
          monthLoading={platform.monthLoading}
        />

        <div className="platform-toolbar">
          <label htmlFor="platform-month">صافي العمولات لشهر:</label>
          <input
            id="platform-month"
            type="month"
            className="wallet-input platform-month-input"
            value={platform.month || currentMonth}
            max={currentMonth}
            onChange={(event) =>
              platform.setMonth(
                event.target.value === currentMonth ? "" : event.target.value,
              )
            }
          />
          {platform.month ? (
            <button
              type="button"
              className="dash-btn dash-btn-secondary"
              onClick={() => platform.setMonth("")}
            >
              الشهر الحالي
            </button>
          ) : null}
        </div>

        <div>
          <div className="wallet-tabs" role="tablist" aria-label="فلتر الحركات">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={platform.filter === tab.id}
                className={`wallet-tab${platform.filter === tab.id ? " is-active" : ""}`}
                onClick={() => platform.setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <section className="dash-panel" role="tabpanel">
            {transactionsBody}
          </section>
        </div>
      </>
    );
  }

  return (
    <div className="wallet-page">
      <PageHeader
        title="أرباح المنصة"
        description="رصيد المنصة وعمولاتها وسجل حركاتها"
        action={
          <div className="wallet-header-actions">
            <button
              type="button"
              className="dash-btn dash-btn-secondary"
              onClick={platform.refresh}
              disabled={platform.refreshing}
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
                className={platform.refreshing ? "wallet-spin" : undefined}
              />{" "}
              تحديث
            </button>
            <button
              type="button"
              className="dash-btn dash-btn-primary"
              onClick={() => setWithdrawOpen(true)}
              disabled={!canWithdraw}
              title={canWithdraw ? undefined : "مفيش رصيد متاح للسحب"}
            >
              <Banknote size={16} aria-hidden="true" /> سحب من رصيد المنصة
            </button>
          </div>
        }
      />

      {body}

      {withdrawOpen ? (
        <PlatformWithdrawModal
          withdrawableCents={withdrawableCents}
          onClose={() => setWithdrawOpen(false)}
          onSuccess={handleWithdrawSuccess}
        />
      ) : null}
    </div>
  );
}
