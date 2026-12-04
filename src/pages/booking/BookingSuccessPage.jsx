import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";
import "./BookingSuccessPage.css";

/*
  الصفحة دي بتتفتح بعد دفع العربون، في حالتين:
  - الدفع من المحفظة: الحجز بيتأكد فورًا والرابط فيه ?ref=... بس
  - الدفع بالكارت: Paymob بيرجّع اليوزر هنا والرابط فيه ?ref=...&success=true|false&pending=true|false
  الـ ref ده مرجع الطلب اللي اتسجّل في bookings.payment_ref

  مهم: الـ URL ممكن أي حد يعدله بإيده، فالحالة الحقيقية بتتاخد من الداتابيز.
  الـ URL (success / pending اللي Paymob بيضيفهم) بنستخدمه بس عشان نعرف نستنى الـ webhook ولا لأ.
*/

const STATES = {
    success: {
        icon: CircleCheck,
        iconClass: "success",
        title: "تم تأكيد حجزك",
        text: "تم استلام العربون وحجزنا لك الميعاد. نشوفك في الملعب!",
    },
    confirming: {
        icon: Clock,
        iconClass: "pending",
        title: "جاري تأكيد الدفع",
        text: "استلمنا الدفع وبنأكد الحجز دلوقتي، ثواني وهيظهر هنا.",
    },
    pending: {
        icon: Clock,
        iconClass: "pending",
        title: "في انتظار الدفع",
        text: "الحجز محفوظ مؤقتًا لحد ما الدفع يتأكد.",
    },
    failed: {
        icon: CircleAlert,
        iconClass: "failed",
        title: "الحجز ماتمش",
        text: "حصلت مشكلة وماتأكدش الدفع. تقدر ترجع وتجرب تاني.",
    },
    notfound: {
        icon: CircleAlert,
        iconClass: "failed",
        title: "مش لاقيين الحجز",
        text: "تأكد من الرابط، أو افتح صفحة حجوزاتي وشوف حالة حجزك من هناك.",
    },
};

const PAYMENT_METHOD_LABELS = {
    wallet: "من المحفظة",
    online: "كارت / محفظة موبايل",
};

const MAX_POLLS = 10; // نستنى الـ webhook لحد 30 ثانية
const POLL_EVERY_MS = 3000;

function resolveState(rows, params) {
    // Paymob بيرجّع success=true|false و pending=true|false في الرابط
    const paidInUrl = params.get("success") === "true";
    const pendingInUrl = params.get("pending") === "true";
    const failedInUrl = params.get("success") === "false" && !pendingInUrl;

    if (rows.some((row) => row.status === "confirmed")) return "success";
    if (failedInUrl) return "failed";

    if (rows.length === 0) return paidInUrl ? "confirming" : "notfound";

    if (rows.every((row) => row.status === "cancelled" || row.status === "rejected")) {
        return "failed";
    }

    if (paidInUrl) return "confirming";

    return "pending";
}

export default function BookingSuccessPage() {
    const [params] = useSearchParams();
    const ref = params.get("ref");
    const paidInUrl = params.get("success") === "true";

    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(Boolean(ref));

    useEffect(() => {
        if (!ref) return;

        let cancelled = false;
        let polls = 0;
        let timer;

        async function load() {
            const { data, error } = await supabase.rpc("get_booking_by_ref", {
                p_ref: ref,
            });

            if (cancelled) return;

            if (error) console.error("Booking fetch error:", error);

            const found = data || [];
            setRows(found);
            setLoading(false);

            // لو رجع من الدفع بنجاح (أو الحجز لسه معلّق) والـ webhook لسه ما أكدش، نحاول تاني كام مرة
            const confirmed = found.some((row) => row.status === "confirmed");
            const stillPending = found.some((row) => row.status === "pending");
            polls += 1;

            if (!confirmed && (paidInUrl || stillPending) && polls < MAX_POLLS) {
                timer = setTimeout(load, POLL_EVERY_MS);
            }
        }

        load();

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [ref, paidInUrl]);

    if (loading) {
        return (
            <main className="success-page" dir="rtl">
                <div className="success-card">
                    <p className="success-loading">جاري التأكد من حالة الحجز...</p>
                </div>
            </main>
        );
    }

    const stateKey = resolveState(rows, params);
    const state = STATES[stateKey];
    const StateIcon = state.icon;

    const sorted = [...rows].sort((a, b) => a.start_time.localeCompare(b.start_time));
    const first = sorted[0];
    const deposit = rows.reduce((sum, row) => sum + Number(row.deposit_amount || 0), 0);

    const paymentLabel = PAYMENT_METHOD_LABELS[first?.payment_method] ?? null;
    const paidFromWallet = first?.payment_method === "wallet";

    let text = state.text;
    if (stateKey === "success" && paidFromWallet) {
        text = "تم دفع العربون من محفظتك وتأكد حجزك. نشوفك في الملعب!";
    }

    return (
        <main className="success-page" dir="rtl">
            <div className="success-card">
                <div className={`success-icon icon-${state.iconClass}`} aria-hidden="true">
                    <StateIcon size={34} />
                </div>

                <h1 className="success-title">{state.title}</h1>
                <p className="success-text">{text}</p>

                {first && (
                    <div className="success-details">
                        <div className="success-row">
                            <span>الملعب</span>
                            <strong>{first.venue_name}</strong>
                        </div>

                        <div className="success-row">
                            <span>التاريخ</span>
                            <strong className="success-ltr">{first.date}</strong>
                        </div>

                        <div className="success-row">
                            <span>الموعد</span>
                            <strong className="success-ltr">
                                {sorted.map((row) => (
                                    <div key={`${row.start_time}-${row.end_time}`}>
                                        {row.start_time.slice(0, 5)} - {row.end_time.slice(0, 5)}
                                    </div>
                                ))}
                            </strong>
                        </div>

                        <div className="success-row">
                            <span>العربون</span>
                            <strong>{deposit.toFixed(2)} جنيه</strong>
                        </div>

                        {paymentLabel && (
                            <div className="success-row">
                                <span>طريقة الدفع</span>
                                <strong>{paymentLabel}</strong>
                            </div>
                        )}
                    </div>
                )}

                <div className="success-actions">
                    {stateKey === "failed" && first?.venue_id ? (
                        <Link
                            className="success-btn success-btn-primary"
                            to={`/book/${first.venue_id}`}
                        >
                            جرّب الحجز تاني
                        </Link>
                    ) : (
                        <Link className="success-btn success-btn-primary" to="/my-bookings">
                            حجوزاتي
                        </Link>
                    )}

                    <Link className="success-btn success-btn-outline" to="/venues">
                        استكشف الملاعب
                    </Link>
                </div>
            </div>
        </main>
    );
}