import { CreditCard, Info } from "lucide-react";
import { useState } from "react";
import { CURRENCY_LABEL, parseAmountToCents } from "../../lib/moneyUtils";
import {
  MAX_TOPUP_EGP,
  MIN_TOPUP_EGP,
  TOPUP_QUICK_AMOUNTS,
} from "../../lib/topupLimits";
import { getWalletErrorMessage } from "../../lib/walletErrors";
import { createTopup } from "../../services/userWalletService";

// المبلغ الجاي من صفحة الحجز في ?amount= (الناقص في الرصيد). بنظبطه بين الحد الأدنى والأقصى.
function readMissingAmount(param) {
  const digits = String(param ?? "").replace(/\D/g, "");
  return Number(digits) || 0;
}

function toInitialAmount(missing) {
  if (!missing) return "";
  return String(Math.min(Math.max(missing, MIN_TOPUP_EGP), MAX_TOPUP_EGP));
}

// كارت شحن المحفظة. amountParam = قيمة ?amount= من الرابط (اختياري)
export default function TopupCard({ amountParam }) {
  const missing = readMissingAmount(amountParam);

  const [amountText, setAmountText] = useState(() => toInitialAmount(missing));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // بنقبل أرقام صحيحة بالجنيه بس (والأرقام العربي بتتحوّل)
  const cents = parseAmountToCents(amountText);
  const amount = cents !== null && cents % 100 === 0 ? cents / 100 : null;

  let validation = "";
  if (amountText.trim() !== "") {
    if (amount === null) {
      validation = "اكتب المبلغ بالجنيه بأرقام صحيحة.";
    } else if (amount < MIN_TOPUP_EGP || amount > MAX_TOPUP_EGP) {
      validation = `المبلغ لازم يكون بين ${MIN_TOPUP_EGP} و${MAX_TOPUP_EGP} ${CURRENCY_LABEL}.`;
    }
  }

  const canSubmit = amount !== null && !validation && !submitting;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    setError("");

    try {
      const data = await createTopup(amount);
      // بنحوّل المستخدم لصفحة الدفع بتاعة Paymob، وهيرجع على /wallet?topup=<ref>
      window.location.href = data.checkout_url;
    } catch (err) {
      console.error("wallet-topup error:", err);
      setError(getWalletErrorMessage(err, "حصلت مشكلة، جرّب تاني."));
      setSubmitting(false);
    }
  }

  return (
    <section className="uw-card" aria-labelledby="uw-topup-title">
      <h2 id="uw-topup-title" className="uw-section-title">
        اشحن محفظتك
      </h2>

      {missing > 0 ? (
        <div className="uw-need-banner" role="status">
          <Info size={18} aria-hidden="true" />
          <span>
            ناقصك <strong>{missing} {CURRENCY_LABEL}</strong> عشان تكمّل حجزك.
            بعد الشحن ارجع للحجز وادفع من المحفظة.
          </span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate>
        <label className="uw-field-label" htmlFor="topup-amount">
          المبلغ ({CURRENCY_LABEL})
        </label>
        <input
          id="topup-amount"
          className={`uw-input${validation ? " is-invalid" : ""}`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          dir="ltr"
          placeholder="مثلًا 100"
          value={amountText}
          onChange={(event) => {
            setAmountText(event.target.value);
            setError("");
          }}
          aria-invalid={Boolean(validation)}
          aria-describedby={validation ? "topup-amount-error" : undefined}
        />
        {validation ? (
          <p id="topup-amount-error" className="uw-field-error" role="alert">
            {validation}
          </p>
        ) : null}

        <div className="uw-chips" role="group" aria-label="مبالغ سريعة">
          {TOPUP_QUICK_AMOUNTS.map((value) => (
            <button
              key={value}
              type="button"
              className={`uw-chip${amountText === String(value) ? " is-active" : ""}`}
              aria-pressed={amountText === String(value)}
              onClick={() => {
                setAmountText(String(value));
                setError("");
              }}
            >
              {value} {CURRENCY_LABEL}
            </button>
          ))}
        </div>

        <button
          type="submit"
          className="btn btn-primary uw-submit"
          disabled={!canSubmit}
        >
          <CreditCard size={18} aria-hidden="true" />
          {submitting ? "جاري تجهيز الدفع..." : "اشحن المحفظة"}
        </button>

        {error ? (
          <p className="uw-field-error uw-submit-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>

      <p className="uw-hint">
        الدفع بالكارت أو بمحفظة الموبايل. الحد الأدنى {MIN_TOPUP_EGP}{" "}
        {CURRENCY_LABEL} والحد الأقصى {MAX_TOPUP_EGP} {CURRENCY_LABEL} في المرة
        الواحدة.
      </p>
    </section>
  );
}
