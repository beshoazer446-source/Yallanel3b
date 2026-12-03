import { CircleCheck, CreditCard, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { CURRENCY_LABEL, formatCents } from "../../lib/moneyUtils";
import "./PaymentMethodModal.css";

// كارد في نص الشاشة لاختيار طريقة دفع العربون: المحفظة أو الكارت / محفظة الموبايل.
// - depositCents: العربون بالقروش (للعرض ومقارنة الرصيد بس، والسيرفر هو اللي بيحسب ويتحقق)
// - balanceCents / walletStatus: من useWallet()
// - onConfirm(method): method = "wallet" أو "online"
// - submitting: الدفع شغال دلوقتي (بنقفل الإلغاء والإغلاق)
export default function PaymentMethodModal({
  depositCents,
  balanceCents,
  walletStatus,
  submitting,
  onConfirm,
  onClose,
}) {
  const [selected, setSelected] = useState(null); // null | "wallet" | "online"
  const dialogRef = useRef(null);

  // أول ما الكارد يفتح: نقفل سكرول الصفحة، ونركّز على الكارد، ونرجّع الفوكس لما يتقفل
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, []);

  // زرار Esc يقفل الكارد (إلا وقت الدفع)
  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape" && !submitting) onClose();
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [submitting, onClose]);

  // الـ Tab يفضل لف جوه الكارد
  function handleKeyDown(event) {
    if (event.key !== "Tab") return;
    const dialog = dialogRef.current;
    const focusable = dialog.querySelectorAll(
      "a[href], button:not([disabled]), input:not([disabled])",
    );
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || active === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // ---------- حالة مربع المحفظة ----------
  const walletReady = walletStatus === "ready";
  const walletEnough = walletReady && balanceCents >= depositCents;
  const missingEgp = Math.ceil((depositCents - balanceCents) / 100);

  let walletSub;
  if (walletStatus === "loading") {
    walletSub = "جاري تحميل رصيدك...";
  } else if (walletReady) {
    walletSub = `رصيدك ${formatCents(balanceCents)} ${CURRENCY_LABEL}`;
  } else {
    walletSub = "تعذر تحميل رصيدك";
  }

  let note = "اختار طريقة الدفع عشان تكمّل.";
  if (selected === "wallet") {
    note = "هيتخصم العربون من رصيدك، والحجز بيتأكد فورًا.";
  } else if (selected === "online") {
    note = "هتتحول لصفحة الدفع الآمنة، والحجز بيتأكد بعد نجاح الدفع.";
  }

  let confirmLabel = "ادفع العربون";
  if (submitting) {
    confirmLabel = selected === "wallet" ? "جاري الدفع..." : "جاري التحويل...";
  }

  return createPortal(
    <div
      className="pm-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="pm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pm-title"
        tabIndex={-1}
        dir="rtl"
        onKeyDown={handleKeyDown}
      >
        <h2 id="pm-title" className="pm-title">
          اختار طريقة الدفع
        </h2>

        <p className="pm-deposit">
          <span>العربون المطلوب</span>
          <strong dir="ltr">
            {formatCents(depositCents)} {CURRENCY_LABEL}
          </strong>
        </p>

        <div className="pm-grid" role="radiogroup" aria-label="طريقة الدفع">
          {/* المحفظة */}
          <div className="pm-cell">
            <label
              className={[
                "pm-option",
                selected === "wallet" ? "is-selected" : "",
                walletEnough ? "" : "is-disabled",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <input
                type="radio"
                name="payment-method"
                value="wallet"
                className="pm-radio"
                checked={selected === "wallet"}
                disabled={!walletEnough || submitting}
                onChange={() => setSelected("wallet")}
              />
              {selected === "wallet" ? (
                <CircleCheck className="pm-check" size={20} aria-hidden="true" />
              ) : null}
              <span className="pm-option-icon">
                <Wallet size={26} aria-hidden="true" />
              </span>
              <span className="pm-option-title">من المحفظة</span>
              <span className="pm-option-sub">{walletSub}</span>
            </label>

            {walletReady && !walletEnough ? (
              <div className="pm-shortfall">
                <p>رصيدك مش كفاية</p>
                <Link to={`/wallet?amount=${missingEgp}`}>
                  اشحن {missingEgp} {CURRENCY_LABEL}
                </Link>
              </div>
            ) : null}
          </div>

          {/* كارت / محفظة موبايل */}
          <div className="pm-cell">
            <label
              className={`pm-option${selected === "online" ? " is-selected" : ""}`}
            >
              <input
                type="radio"
                name="payment-method"
                value="online"
                className="pm-radio"
                checked={selected === "online"}
                disabled={submitting}
                onChange={() => setSelected("online")}
              />
              {selected === "online" ? (
                <CircleCheck className="pm-check" size={20} aria-hidden="true" />
              ) : null}
              <span className="pm-option-icon">
                <CreditCard size={26} aria-hidden="true" />
              </span>
              <span className="pm-option-title">كارت / محفظة موبايل</span>
              <span className="pm-option-sub">فيزا، ماستركارد، فودافون كاش</span>
            </label>
          </div>
        </div>

        <p className="pm-note" aria-live="polite">
          {note}
        </p>

        <div className="pm-actions">
          <button
            type="button"
            className="btn btn-primary pm-confirm"
            disabled={!selected || submitting}
            onClick={() => onConfirm(selected)}
          >
            {confirmLabel}
          </button>
          <button
            type="button"
            className="btn btn-outline pm-cancel"
            disabled={submitting}
            onClick={onClose}
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
