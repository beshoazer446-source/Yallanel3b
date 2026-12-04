import { CircleAlert, Info, Wallet } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "./CancelBookingModal.css";

// كارد تأكيد إلغاء الحجز.
// - refundText: نص مبلغ العربون اللي هيرجع للمحفظة (مثلًا "75.00 ج.م")، أو null لو الحجز لسه ما اتدفعش
// - error: رسالة خطأ من السيرفر (مثلًا فات الوقت المسموح)
export default function CancelBookingModal({
  venueName,
  bookingRef,
  dateText,
  timeText,
  refundText,
  submitting,
  error,
  onConfirm,
  onClose,
}) {
  const dialogRef = useRef(null);

  // قفل سكرول الصفحة، تركيز على الكارد، ورجوع الفوكس لما يتقفل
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

  // زرار Esc يقفل الكارد (إلا وقت الإلغاء)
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
    const focusable = dialog.querySelectorAll("a[href], button:not([disabled])");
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

  return createPortal(
    <div
      className="cb-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="cb-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cb-title"
        tabIndex={-1}
        dir="rtl"
        onKeyDown={handleKeyDown}
      >
        <h2 id="cb-title" className="cb-title">
          إلغاء الحجز
        </h2>

        <div className="cb-summary">
          <div className="cb-row">
            <span>الملعب</span>
            <strong>{venueName}</strong>
          </div>
          <div className="cb-row">
            <span>رقم الحجز</span>
            <strong dir="ltr">{bookingRef}</strong>
          </div>
          <div className="cb-row">
            <span>التاريخ</span>
            <strong>{dateText}</strong>
          </div>
          <div className="cb-row">
            <span>الموعد</span>
            <strong>{timeText}</strong>
          </div>
        </div>

        {refundText ? (
          <div className="cb-info cb-info-refund">
            <Wallet size={18} aria-hidden="true" />
            <span>
              العربون (<strong>{refundText}</strong>) هيرجع لمحفظتك فورًا بعد
              الإلغاء.
            </span>
          </div>
        ) : (
          <div className="cb-info">
            <Info size={18} aria-hidden="true" />
            <span>الحجز لسه ما اتدفعش، فهيتلغي من غير أي خصم.</span>
          </div>
        )}

        <p className="cb-warning">
          مينفعش تتراجع عن الإلغاء، والميعاد هيتفتح لغيرك.
        </p>

        {error ? (
          <p className="cb-error" role="alert">
            <CircleAlert size={16} aria-hidden="true" /> {error}
          </p>
        ) : null}

        <div className="cb-actions">
          <button
            type="button"
            className="btn cb-confirm"
            disabled={submitting}
            onClick={onConfirm}
          >
            {submitting ? "جاري الإلغاء..." : "تأكيد الإلغاء"}
          </button>
          <button
            type="button"
            className="btn btn-outline cb-back"
            disabled={submitting}
            onClick={onClose}
          >
            تراجع
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
