import { useState } from "react";
import {
  CURRENCY_LABEL,
  centsToDecimalString,
  formatCents,
  parseAmountToCents,
} from "../../../lib/moneyUtils";
import { getPlatformErrorMessage } from "../../../lib/platformWalletErrors";
import { withdrawFromPlatform } from "../../../services/platformWalletService";
import FormField from "../../dashboard/ui/FormField";
import Modal from "../../dashboard/ui/Modal";

const NOTE_MIN = 3;
const NOTE_MAX = 300;

// تحقق الواجهة (الباك إند هو اللي بيفصل في الآخر)
function validate({ amount, note }, withdrawableCents) {
  const errors = {};

  const cents = parseAmountToCents(amount);
  if (cents === null) {
    errors.amount = "اكتب مبلغًا صحيحًا (حتى رقمين بعد العلامة العشرية).";
  } else if (cents > withdrawableCents) {
    errors.amount = "المبلغ أكبر من المتاح للسحب.";
  }

  const cleanNote = note.trim();
  if (cleanNote.length < NOTE_MIN || cleanNote.length > NOTE_MAX) {
    errors.note = `اكتب ملاحظة توضح تفاصيل السحب (من ${NOTE_MIN} إلى ${NOTE_MAX} حرف).`;
  }

  return { errors, cents, cleanNote };
}

// بيتعمل mount جديد في كل مرة بتتفتح، فالحقول بتبدأ فاضية دايمًا
// withdrawableCents: المتاح للسحب بالقروش (withdrawable_balance وليس الرصيد الكلي)
export default function PlatformWithdrawModal({
  withdrawableCents,
  onClose,
  onSuccess,
}) {
  const [step, setStep] = useState("form"); // form | review
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({});
  const [checked, setChecked] = useState(null);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleContinue(event) {
    event.preventDefault();
    const result = validate({ amount, note }, withdrawableCents);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) return;

    setChecked({ cents: result.cents, note: result.cleanNote });
    setSubmitError("");
    setStep("review");
  }

  async function handleConfirm() {
    if (submitting || !checked) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      await withdrawFromPlatform({
        amount: centsToDecimalString(checked.cents),
        note: checked.note,
      });
      onSuccess(formatCents(checked.cents));
    } catch (error) {
      console.error("admin_withdraw_platform error:", error);
      setSubmitError(getPlatformErrorMessage(error));
      setSubmitting(false);
    }
  }

  if (step === "review" && checked) {
    return (
      <Modal
        open
        title="مراجعة السحب من رصيد المنصة"
        onClose={onClose}
        closeDisabled={submitting}
      >
        <dl className="wallet-summary">
          <div>
            <dt>المبلغ</dt>
            <dd dir="ltr">
              {formatCents(checked.cents)} {CURRENCY_LABEL}
            </dd>
          </div>
          <div>
            <dt>المتاح للسحب بعد العملية</dt>
            <dd dir="ltr">
              {formatCents(withdrawableCents - checked.cents)} {CURRENCY_LABEL}
            </dd>
          </div>
          <div>
            <dt>الملاحظة</dt>
            <dd>{checked.note}</dd>
          </div>
        </dl>

        <p className="dash-dialog-message">
          هيتخصم المبلغ من رصيد المنصة فورًا، وهيتسجّل السحب باسمك مع الملاحظة.
          العملية دي مينفعش تتراجع.
        </p>

        {submitError ? (
          <p className="wallet-notice is-danger" role="alert">
            {submitError}
          </p>
        ) : null}

        <div className="dash-dialog-actions">
          <button
            type="button"
            className="dash-btn dash-btn-primary"
            onClick={handleConfirm}
            disabled={submitting}
          >
            {submitting ? "جاري السحب..." : "تأكيد السحب"}
          </button>
          <button
            type="button"
            className="dash-btn dash-btn-secondary"
            onClick={() => setStep("form")}
            disabled={submitting}
          >
            رجوع
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open title="سحب من رصيد المنصة" onClose={onClose}>
      <form className="wallet-modal-form" onSubmit={handleContinue} noValidate>
        <FormField
          label={`المبلغ (${CURRENCY_LABEL})`}
          required
          hint={`المتاح للسحب: ${formatCents(withdrawableCents)} ${CURRENCY_LABEL}`}
          error={errors.amount}
        >
          <div className="wallet-amount-row">
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              dir="ltr"
              placeholder="0.00"
              className={`wallet-input${errors.amount ? " is-invalid" : ""}`}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <button
              type="button"
              className="dash-btn dash-btn-secondary"
              disabled={withdrawableCents <= 0}
              onClick={() => setAmount(centsToDecimalString(withdrawableCents))}
            >
              سحب الكل
            </button>
          </div>
        </FormField>

        <FormField
          label="ملاحظة"
          required
          hint="اكتب تفاصيل السحب (مثلًا: تحويل لحساب الشركة). بتتسجّل مع العملية."
          error={errors.note}
        >
          <textarea
            rows={3}
            maxLength={NOTE_MAX}
            className={`wallet-input platform-note-input${errors.note ? " is-invalid" : ""}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </FormField>

        <div className="dash-dialog-actions">
          <button type="submit" className="dash-btn dash-btn-primary">
            متابعة
          </button>
          <button
            type="button"
            className="dash-btn dash-btn-secondary"
            onClick={onClose}
          >
            إلغاء
          </button>
        </div>
      </form>
    </Modal>
  );
}
