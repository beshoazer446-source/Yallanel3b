import { CircleAlert, CircleCheck, Clock, Receipt } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import TopupCard from "../../components/wallet/TopupCard";
import TransactionsList from "../../components/wallet/TransactionsList";
import useTopupReturn from "../../components/wallet/useTopupReturn";
import useWalletTransactions from "../../components/wallet/useWalletTransactions";
import WalletBalanceCard from "../../components/wallet/WalletBalanceCard";
import "../../components/wallet/wallet.css";
import "../../components/wallet/wallet-page.css";
import { useWallet } from "../../context/useWallet";

// رسالة حالة الشحن بعد الرجوع من Paymob (?topup=<ref>)
const TOPUP_NOTICES = {
  checking: {
    icon: Clock,
    className: "",
    text: "بنأكد عملية الشحن... ثواني وهيتحدّث رصيدك.",
  },
  paid: {
    icon: CircleCheck,
    className: "is-success",
    text: "تم شحن رصيدك بنجاح. تقدر ترجع للحجز وتدفع من المحفظة.",
  },
  failed: {
    icon: CircleAlert,
    className: "is-danger",
    text: "عملية الشحن ماتمتش. جرّب تاني أو استخدم وسيلة دفع تانية.",
  },
  timeout: {
    icon: Clock,
    className: "",
    text: "لسه مستنيين تأكيد الدفع. لو اتخصم منك مبلغ، الرصيد هيظهر هنا خلال دقايق. حدّث الصفحة بعد شوية.",
  },
};

function HistorySkeleton() {
  return (
    <div aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className="uw-skeleton uw-skeleton-row" />
      ))}
    </div>
  );
}

function HistoryError({ message, onRetry }) {
  return (
    <div className="wallet-notice is-danger uw-history-error" role="alert">
      <CircleAlert size={18} aria-hidden="true" />
      <span>{message}</span>
      <button type="button" className="btn btn-outline" onClick={onRetry}>
        إعادة المحاولة
      </button>
    </div>
  );
}

const EMPTY_STATE = (
  <div className="uw-empty">
    <span className="uw-empty-icon">
      <Receipt size={28} aria-hidden="true" />
    </span>
    <h3>لا توجد معاملات بعد</h3>
    <p>اشحن محفظتك أو ادفع عربون حجز، وهتلاقي كل معاملاتك هنا.</p>
  </div>
);

export default function WalletPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const topupRef = searchParams.get("topup");
  const amountParam = searchParams.get("amount");

  const wallet = useWallet();
  const history = useWalletTransactions(wallet.walletId);

  // بعد الرجوع من Paymob: نستنى تأكيد الشحن، نحدّث الرصيد والسجل، ونمسح ?topup= من الرابط
  const topupState = useTopupReturn(topupRef, {
    onPaid: () => {
      wallet.refresh();
      history.reload();
    },
    onFinish: () => {
      const next = new URLSearchParams(searchParams);
      next.delete("topup");
      setSearchParams(next, { replace: true });
    },
  });

  function handleRefresh() {
    wallet.refresh();
    history.reload();
  }

  const notice = TOPUP_NOTICES[topupState];
  const NoticeIcon = notice?.icon;

  let historyBody;
  if (wallet.status === "error") {
    historyBody = (
      <HistoryError message={wallet.error} onRetry={wallet.refresh} />
    );
  } else if (wallet.status !== "ready" || history.status === "loading") {
    historyBody = <HistorySkeleton />;
  } else if (history.status === "error") {
    historyBody = (
      <HistoryError message={history.error} onRetry={history.reload} />
    );
  } else {
    historyBody = (
      <TransactionsList
        transactions={history.transactions}
        hasMore={history.hasMore}
        loadingMore={history.loadingMore}
        moreError={history.moreError}
        onLoadMore={history.loadMore}
        emptyState={EMPTY_STATE}
        bookingLinkTo="/my-bookings"
        loadMoreClassName="btn btn-outline"
      />
    );
  }

  return (
    <div className="uw-page" dir="rtl">
      <header className="uw-header">
        <span className="uw-eyebrow">محفظتك الإلكترونية</span>
        <h1>محفظتي</h1>
        <p>اشحن رصيدك وادفع عربون حجوزاتك منه بضغطة واحدة.</p>
      </header>

      <WalletBalanceCard
        status={wallet.status}
        balanceCents={wallet.balanceCents}
        refreshing={wallet.refreshing}
        onRefresh={handleRefresh}
      />

      {notice ? (
        <div
          className={`wallet-notice ${notice.className}`.trim()}
          role={topupState === "failed" ? "alert" : "status"}
        >
          <NoticeIcon size={18} aria-hidden="true" />
          <span>{notice.text}</span>
        </div>
      ) : null}

      <TopupCard amountParam={amountParam} />

      <section
        className="uw-card uw-card--flush"
        aria-labelledby="uw-history-title"
      >
        <div className="uw-card-head">
          <h2 id="uw-history-title" className="uw-section-title">
            سجل المعاملات
          </h2>
        </div>
        {historyBody}
      </section>
    </div>
  );
}
