import { useEffect, useRef, useState } from "react";
import { fetchTopupStatus } from "../../services/userWalletService";

const MAX_TRIES = 10; // 10 محاولات × 3 ثواني = حوالي 30 ثانية
const DELAY_MS = 3000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// بعد الرجوع من Paymob على /wallet?topup=<ref>: الـ webhook ممكن يتأخر ثواني،
// فبنسأل عن حالة الشحن كل 3 ثواني لحد ما تبقى paid أو failed أو يخلص الوقت.
// الحالة: idle | checking | paid | failed | timeout
// onPaid: بتتنادى لما الشحن يتأكد (نحدّث الرصيد والسجل)
// onFinish: بتتنادى لما نخلص في أي حالة (نمسح ?topup= من الرابط)
export default function useTopupReturn(ref, { onPaid, onFinish } = {}) {
  const [state, setState] = useState(ref ? "checking" : "idle");

  // نحتفظ بآخر نسخة من الدوال من غير ما نعيد تشغيل الـ polling
  const callbacks = useRef({ onPaid, onFinish });
  useEffect(() => {
    callbacks.current = { onPaid, onFinish };
  });

  useEffect(() => {
    if (!ref) return undefined;
    let cancelled = false;

    async function check() {
      for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
        try {
          const status = await fetchTopupStatus(ref);
          if (cancelled) return;

          if (status === "paid") {
            setState("paid");
            callbacks.current.onPaid?.();
            callbacks.current.onFinish?.();
            return;
          }
          if (status === "failed") {
            setState("failed");
            callbacks.current.onFinish?.();
            return;
          }
        } catch (error) {
          // فشل مؤقت في السؤال: نكمل المحاولات
          console.error("Top-up status check failed:", error);
        }

        await wait(DELAY_MS);
        if (cancelled) return;
      }

      setState("timeout");
      callbacks.current.onFinish?.();
    }

    check();

    return () => {
      cancelled = true;
    };
  }, [ref]);

  return state;
}
