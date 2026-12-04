import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowDownUp,
  CalendarDays,
  CircleCheckBig,
  Clock,
  Coins,
  MapPin,
  MapPinned,
  RefreshCw,
  Share2,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import CancelBookingModal from "../../components/booking/CancelBookingModal";
import { useAuth } from "../../context/useAuth";
import { useWallet } from "../../context/useWallet";
import { CURRENCY_LABEL, formatMoney } from "../../lib/moneyUtils";
import { getWalletErrorMessage } from "../../lib/walletErrors";
import { getUserBookings } from "../../services/bookingsService";
import { cancelMyBooking } from "../../services/cancelBookingService";

const statusLabels = {
  pending: "بانتظار الدفع",
  confirmed: "مؤكد",
  rejected: "مرفوض",
  cancelled: "ملغي",
};

const arabicDays = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

function statusBadgeStyle(status) {
  if (status === "confirmed") {
    return {
      color: "#16a34a",
      background: "rgba(22, 163, 74, 0.12)",
      border: "1px solid rgba(22, 163, 74, 0.35)",
    };
  }
  if (status === "pending") {
    return {
      color: "#d99b06",
      background: "rgba(245, 185, 33, 0.12)",
      border: "1px solid rgba(245, 185, 33, 0.35)",
    };
  }
  return {
    color: "#dc2626",
    background: "rgba(220, 38, 38, 0.12)",
    border: "1px solid rgba(220, 38, 38, 0.35)",
  };
}

function formatTime12(timeStr) {
  if (!timeStr) return "";
  const parts = timeStr.slice(0, 5).split(":");
  let hour = parseInt(parts[0], 10);
  const minutes = parts[1] || "00";
  const period = hour >= 12 ? "م" : "ص";
  if (hour === 0) hour = 12;
  else if (hour > 12) hour -= 12;
  return `${hour}:${minutes} ${period}`;
}

function parseBookingDateParts(dateStr) {
  if (!dateStr) return null;
  const clean = String(dateStr).trim();

  let match = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    return {
      year: Number(match[1]),
      month: Number(match[2]),
      day: Number(match[3]),
      iso: `${match[1]}-${String(match[2]).padStart(2, "0")}-${String(match[3]).padStart(2, "0")}`,
    };
  }

  match = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (match) {
    return {
      year: Number(match[3]),
      month: Number(match[2]),
      day: Number(match[1]),
      iso: `${match[3]}-${String(match[2]).padStart(2, "0")}-${String(match[1]).padStart(2, "0")}`,
    };
  }

  return null;
}

function formatArabicDate(dateStr) {
  const parts = parseBookingDateParts(dateStr);
  if (!parts) return dateStr || "";
  const parsed = new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0);
  if (Number.isNaN(parsed.getTime())) return parts.iso;
  return `${arabicDays[parsed.getDay()]} · ${parts.iso}`;
}

function getBookingRef(booking) {
  const rawCode =
    booking?.booking_number ??
    booking?.booking_code ??
    booking?.code ??
    booking?.id;
  if (rawCode == null) return "#BK-0";
  const str = String(rawCode).trim();
  if (str.startsWith("#")) return str.toUpperCase();
  if (/^BK[-_]/i.test(str)) return `#${str.toUpperCase()}`;
  if (/^\d+$/.test(str)) return `#BK-${str}`;
  return `#BK-${str.slice(0, 8).toUpperCase()}`;
}

function compareBookingsByNumber(a, b, sortOrder = "asc") {
  const refA = getBookingRef(a);
  const refB = getBookingRef(b);

  const numMatchA = refA.match(/(\d+)/);
  const numMatchB = refB.match(/(\d+)/);

  let diff = 0;
  if (numMatchA && numMatchB) {
    diff = Number(numMatchA[1]) - Number(numMatchB[1]);
  } else {
    diff = refA.localeCompare(refB, undefined, { numeric: true });
  }

  if (diff === 0) {
    diff = refA.localeCompare(refB, undefined, { numeric: true });
  }

  return sortOrder === "asc" ? diff : -diff;
}

// ---------- الإلغاء ----------

// ميعاد بداية الحجز (بتوقيت الجهاز)
function getBookingStart(booking) {
  const parts = parseBookingDateParts(booking?.date);
  if (!parts || !booking?.start_time) return null;
  const [hours, minutes] = booking.start_time.slice(0, 5).split(":").map(Number);
  return new Date(parts.year, parts.month - 1, parts.day, hours, minutes, 0);
}

function formatDeadline(date) {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return `${arabicDays[date.getDay()]} ${iso} الساعة ${formatTime12(`${hh}:${mm}`)}`;
}

// الإلغاء متاح للحجز المعلّق أو المؤكد قبل الميعاد بـ cancellation_hours ساعة.
// ده للعرض بس، والسيرفر هو اللي بيحسم (ويرجّع too late to cancel لو فات الوقت).
// state: none = مفيش إلغاء | open = متاح | closed = فات الوقت
function getCancelInfo(booking, nowMs) {
  if (booking.status !== "pending" && booking.status !== "confirmed") {
    return { state: "none" };
  }

  const start = getBookingStart(booking);
  if (!start || start.getTime() <= nowMs) return { state: "none" };

  const hours = Number(booking.venue?.cancellation_hours);
  if (booking.venue?.cancellation_hours != null && Number.isFinite(hours)) {
    const deadline = new Date(start.getTime() - hours * 3600000);
    if (nowMs > deadline.getTime()) return { state: "closed", hours };
    return { state: "open", deadline, hours };
  }

  // لو مش عارفين cancellation_hours نسيب السيرفر يقرر
  return { state: "open", deadline: null, hours: null };
}

export default function MyBookingsPage() {
  const { user } = useAuth();
  const wallet = useWallet();
  const location = useLocation();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionSuccess, setActionSuccess] = useState(null); // { text, walletLink }
  const [filterTab, setFilterTab] = useState("all");
  const [sortOrder, setSortOrder] = useState("asc");
  const [nowMs, setNowMs] = useState(() => Date.now());

  // كارد تأكيد الإلغاء
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelError, setCancelError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    if (!user?.id) return;
    try {
      const result = await getUserBookings(user.id);
      setBookings(Array.isArray(result) ? result : []);
      setNowMs(Date.now());
      setError("");
    } catch (loadError) {
      setError(loadError.message || "تعذر تحميل حجوزاتك.");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    const initialLoadId = window.setTimeout(() => void loadBookings(), 0);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadBookings();
    }, 15000);
    const onFocus = () => void loadBookings();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearTimeout(initialLoadId);
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadBookings]);

  function openCancel(booking) {
    setCancelError("");
    setActionSuccess(null);
    setCancelTarget(booking);
  }

  function closeCancel() {
    if (cancelling) return;
    setCancelTarget(null);
    setCancelError("");
  }

  async function handleConfirmCancel() {
    if (!cancelTarget || cancelling) return;

    const target = cancelTarget;
    const refunded = target.status === "confirmed" && target.deposit_amount != null;

    setCancelling(true);
    setCancelError("");

    try {
      await cancelMyBooking(target.id);

      setActionSuccess(
        refunded
          ? {
              text: `تم إلغاء الحجز، ورجع العربون (${formatMoney(target.deposit_amount)} ${CURRENCY_LABEL}) لمحفظتك.`,
              walletLink: true,
            }
          : { text: "تم إلغاء الحجز.", walletLink: false },
      );
      setCancelTarget(null);
      wallet.refresh(); // نحدّث الرصيد اللي في الـ navbar
      await loadBookings();
    } catch (cancelException) {
      console.error("cancel_booking error:", cancelException);
      setCancelError(getWalletErrorMessage(cancelException, "تعذر إلغاء الحجز."));
      void loadBookings(); // ممكن حالة الحجز اتغيّرت
    } finally {
      setCancelling(false);
    }
  }

  function buildShareText(booking) {
    const venueName = booking.venue?.name || "الملعب";
    const timeFormatted = `${formatTime12(booking.start_time)} إلى ${formatTime12(booking.end_time)}`;
    const remaining =
      booking.price != null && booking.deposit_amount != null
        ? `${booking.price - booking.deposit_amount} جنيه`
        : "";

    return [
      "تفاصيل حجز الماتش - يلا نلعب",
      `رقم الحجز: ${getBookingRef(booking)}`,
      `الملعب: ${venueName}`,
      `التاريخ: ${booking.date}`,
      `الموعد: ${timeFormatted}`,
      remaining ? `المتبقي في الملعب: ${remaining}` : "",
      booking.venue?.maps_url ? `الموقع: ${booking.venue.maps_url}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  function isMobileDevice() {
    const isIPadOS =
      navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;

    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || isIPadOS;
  }

  async function handleShare(booking) {
    const text = buildShareText(booking);

    if (isMobileDevice() && navigator.share) {
      try {
        await navigator.share({ title: "تفاصيل الحجز", text });
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Share failed:", err);
        }
      }
      return;
    }

    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  const stats = useMemo(() => {
    const confirmedCount = bookings.filter((b) => b.status === "confirmed").length;
    const cancelledCount = bookings.filter(
      (b) => b.status === "cancelled" || b.status === "rejected"
    ).length;
    return {
      total: bookings.length,
      confirmed: confirmedCount,
      cancelled: cancelledCount,
    };
  }, [bookings]);

  const sortedAndFilteredBookings = useMemo(() => {
    const filtered = bookings.filter((booking) => {
      if (filterTab === "all") return true;
      if (filterTab === "confirmed") return booking.status === "confirmed";
      if (filterTab === "pending") return booking.status === "pending";
      if (filterTab === "cancelled") {
        return booking.status === "cancelled" || booking.status === "rejected";
      }
      return true;
    });

    return [...filtered].sort((a, b) =>
      compareBookingsByNumber(a, b, sortOrder)
    );
  }, [bookings, filterTab, sortOrder]);

  return (
    <section
      className="container"
      dir="rtl"
      style={{
        paddingTop: 28,
        paddingBottom: 64,
        maxWidth: 880,
      }}
    >
      {/* رأس الصفحة */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          paddingBottom: 16,
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div>
          <h1
            style={{
              color: "var(--text-strong)",
              fontSize: 24,
              fontWeight: 800,
              margin: 0,
            }}
          >
            حجوزاتي
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: 13.5, margin: "4px 0 0" }}>
            مواعيد ماتشاتك وحالة الحجوزات والمبالغ المتبقية
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          style={{
            fontSize: 13,
            padding: "8px 14px",
            borderRadius: 9,
            fontWeight: 700,
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
          }}
          onClick={() => void loadBookings()}
        >
          <RefreshCw size={15} />
          <span>تحديث</span>
        </button>
      </div>

      {/* ملخص سريع */}
      {!loading && bookings.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: 10,
            marginTop: 16,
          }}
        >
          <div
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              background: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          >
            <span style={{ fontSize: 12, color: "var(--text-muted)", display: "block" }}>
              إجمالي الحجوزات
            </span>
            <strong style={{ fontSize: 19, color: "var(--text-strong)" }}>
              {stats.total}
            </strong>
          </div>

          <div
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              background: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          >
            <span style={{ fontSize: 12, color: "var(--text-muted)", display: "block" }}>
              المؤكدة
            </span>
            <strong style={{ fontSize: 19, color: "#16a34a" }}>
              {stats.confirmed}
            </strong>
          </div>

          <div
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              background: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          >
            <span style={{ fontSize: 12, color: "var(--text-muted)", display: "block" }}>
              الملغية / المرفوضة
            </span>
            <strong style={{ fontSize: 19, color: "#dc2626" }}>
              {stats.cancelled}
            </strong>
          </div>
        </div>
      )}

      {/* ملاحظة الحجز */}
      <div
        style={{
          marginTop: 12,
          padding: "10px 14px",
          borderRadius: 10,
          background: "var(--surface)",
          border: "1px solid var(--border)",
          fontSize: 12.5,
          color: "var(--text-muted)",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <ShieldCheck size={17} style={{ color: "#f5b921", flexShrink: 0 }} />
        <span>
          يتم تأكيد الحجوزات وإدارة المواعيد عبر المنصة، وباقي المبلغ يُدفع في الملعب حسب الاتفاق.
          ولو لغيت حجز مؤكد في الوقت المسموح، العربون بيرجع لمحفظتك فورًا.
        </span>
      </div>

      {location.state?.bookingCreated && (
        <p
          role="status"
          style={{
            marginTop: 12,
            color: "#16a34a",
            fontWeight: 700,
            fontSize: 13.5,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <CircleCheckBig size={17} /> تم تسجيل حجزك بنجاح.
        </p>
      )}

      {actionSuccess && (
        <p
          role="status"
          style={{
            marginTop: 12,
            color: "#16a34a",
            fontWeight: 700,
            fontSize: 13.5,
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 6,
          }}
        >
          <CircleCheckBig size={17} /> {actionSuccess.text}
          {actionSuccess.walletLink && (
            <Link
              to="/wallet"
              style={{ color: "inherit", textDecoration: "underline" }}
            >
              عرض المحفظة
            </Link>
          )}
        </p>
      )}

      {error && (
        <p role="alert" style={{ marginTop: 12, color: "#dc2626", fontWeight: 700, fontSize: 13.5 }}>
          {error}
        </p>
      )}

      {/* الفلترة والترتيب برقم الحجز */}
      {!loading && bookings.length > 0 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            marginTop: 18,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "all", label: `الكل (${stats.total})` },
              { id: "confirmed", label: `المؤكدة (${stats.confirmed})` },
              { id: "cancelled", label: `الملغية (${stats.cancelled})` },
            ].map((tab) => {
              const active = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  style={{
                    border: active
                      ? "1px solid #f5b921"
                      : "1px solid var(--border)",
                    background: active ? "#f5b921" : "var(--surface)",
                    color: active ? "#0b1411" : "var(--text)",
                    padding: "6px 13px",
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 12px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--text-strong)",
              fontSize: 12.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <ArrowDownUp size={14} style={{ color: "#f5b921" }} />
            <span>
              {sortOrder === "asc"
                ? "رقم الحجز: تصاعدي"
                : "رقم الحجز: تنازلي"}
            </span>
          </button>
        </div>
      )}

      {loading ? (
        <p style={{ padding: 32, textAlign: "center", color: "var(--text-muted)" }}>
          جاري تحميل الحجوزات...
        </p>
      ) : bookings.length === 0 ? (
        <div
          className="card"
          style={{
            padding: 36,
            marginTop: 18,
            textAlign: "center",
            borderRadius: 12,
            border: "1px solid var(--border)",
          }}
        >
          <MapPin size={32} color="#f5b921" aria-hidden="true" />
          <h2 style={{ fontSize: 18, marginTop: 10, color: "var(--text-strong)" }}>
            لا توجد حجوزات حتى الآن
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: 13.5, marginTop: 4 }}>
            تصفح الملاعب المتاحة واحجز موعد ماتشك القادم.
          </p>
          <Link
            to="/venues"
            className="btn btn-primary"
            style={{ marginTop: 14, display: "inline-block" }}
          >
            تصفح الملاعب
          </Link>
        </div>
      ) : sortedAndFilteredBookings.length === 0 ? (
        <div
          className="card"
          style={{
            padding: 24,
            marginTop: 18,
            textAlign: "center",
            borderRadius: 12,
            border: "1px solid var(--border)",
          }}
        >
          <p style={{ color: "var(--text-muted)", margin: 0, fontSize: 13.5 }}>
            لا توجد حجوزات مطابقة لهذا الفلتر.
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 14, marginTop: 16 }}>
          {sortedAndFilteredBookings.map((booking) => {
            const bookingRef = getBookingRef(booking);
            const badgeStyle = statusBadgeStyle(booking.status);
            const cancelInfo = getCancelInfo(booking, nowMs);
            const remainingAmount =
              booking.price != null && booking.deposit_amount != null
                ? booking.price - booking.deposit_amount
                : null;

            return (
              <article
                key={booking.id}
                className="card"
                style={{
                  borderRadius: 12,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  padding: "16px 18px",
                }}
              >
                {/* صف العنوان ورقم الحجز والحالة */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <h2
                        style={{
                          fontSize: 17.5,
                          color: "var(--text-strong)",
                          fontWeight: 700,
                          margin: 0,
                        }}
                      >
                        {booking.venue?.name || `ملعب #${booking.venue_id}`}
                      </h2>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          padding: "2px 8px",
                          borderRadius: 6,
                          background: "rgba(245, 185, 33, 0.1)",
                          color: "#f5b921",
                          border: "1px solid rgba(245, 185, 33, 0.25)",
                          fontFamily: "monospace",
                          direction: "ltr",
                        }}
                      >
                        {bookingRef}
                      </span>
                    </div>

                    {booking.venue?.address && (
                      <p
                        style={{
                          color: "var(--text-muted)",
                          fontSize: 12.5,
                          margin: "5px 0 0",
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <MapPinned size={14} style={{ color: "var(--text-muted)" }} />
                        <span>{booking.venue.address}</span>
                      </p>
                    )}
                  </div>

                  <span
                    style={{
                      ...badgeStyle,
                      padding: "4px 11px",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {statusLabels[booking.status] || booking.status}
                  </span>
                </div>

                {/* تفاصيل الموعد والمبلغ */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: 12,
                    marginTop: 14,
                    padding: "12px 14px",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                  }}
                >
                  <div>
                    <span
                      style={{
                        fontSize: 11.5,
                        color: "var(--text-muted)",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <CalendarDays size={13} />
                      التاريخ
                    </span>
                    <strong
                      style={{
                        fontSize: 13.5,
                        color: "var(--text-strong)",
                        display: "block",
                        marginTop: 3,
                      }}
                    >
                      {formatArabicDate(booking.date)}
                    </strong>
                  </div>

                  <div>
                    <span
                      style={{
                        fontSize: 11.5,
                        color: "var(--text-muted)",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <Clock size={13} />
                      الموعد
                    </span>
                    <strong
                      style={{
                        fontSize: 13.5,
                        color: "var(--text-strong)",
                        display: "block",
                        marginTop: 3,
                      }}
                    >
                      {formatTime12(booking.start_time)} -{" "}
                      {formatTime12(booking.end_time)}
                    </strong>
                  </div>

                  {booking.price != null && (
                    <div>
                      <span
                        style={{
                          fontSize: 11.5,
                          color: "var(--text-muted)",
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Coins size={13} />
                        الإجمالي
                      </span>
                      <strong
                        style={{
                          fontSize: 13.5,
                          color: "var(--text-strong)",
                          display: "block",
                          marginTop: 3,
                        }}
                      >
                        {booking.price} جنيه
                      </strong>
                    </div>
                  )}

                  {remainingAmount != null && (
                    <div>
                      <span
                        style={{
                          fontSize: 11.5,
                          color: "var(--text-muted)",
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Wallet size={13} />
                        المتبقي في الملعب
                      </span>
                      <strong
                        style={{
                          fontSize: 13.5,
                          color: "#f5b921",
                          display: "block",
                          marginTop: 3,
                        }}
                      >
                        {remainingAmount} جنيه
                      </strong>
                    </div>
                  )}
                </div>

                {/* أزرار الكارت */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                    marginTop: 14,
                    paddingTop: 12,
                    borderTop: "1px solid var(--border)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      flexWrap: "wrap",
                      alignItems: "center",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => void handleShare(booking)}
                      className="btn btn-outline"
                      style={{
                        fontSize: 12.5,
                        padding: "6px 12px",
                        borderRadius: 8,
                        fontWeight: 600,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <Share2 size={14} />
                      <span>مشاركة تفاصيل المباراة</span>
                    </button>

                    {booking.venue?.maps_url && (
                      <a
                        href={booking.venue.maps_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline"
                        style={{
                          fontSize: 12.5,
                          padding: "6px 12px",
                          borderRadius: 8,
                          fontWeight: 600,
                        }}
                      >
                        الموقع
                      </a>
                    )}

                    <Link
                      to={`/venues/${booking.venue_id}`}
                      style={{
                        fontSize: 12.5,
                        color: "#f5b921",
                        fontWeight: 600,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "5px 8px",
                        textDecoration: "none",
                      }}
                    >
                      <MapPin size={14} aria-hidden="true" />
                      <span>الملعب</span>
                    </Link>
                  </div>

                  {/* الإلغاء: متاح قبل الميعاد بـ cancellation_hours ساعة */}
                  {cancelInfo.state === "open" && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-end",
                        gap: 4,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => openCancel(booking)}
                        style={{
                          fontSize: 12,
                          padding: "6px 12px",
                          borderRadius: 8,
                          border: "1px solid rgba(220, 38, 38, 0.35)",
                          background: "rgba(220, 38, 38, 0.1)",
                          color: "#f87171",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        إلغاء الحجز
                      </button>
                      {cancelInfo.deadline && (
                        <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                          الإلغاء متاح حتى {formatDeadline(cancelInfo.deadline)}
                        </span>
                      )}
                    </div>
                  )}

                  {cancelInfo.state === "closed" && (
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      انتهى وقت الإلغاء ({cancelInfo.hours} ساعة قبل الميعاد)
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* كارد تأكيد الإلغاء */}
      {cancelTarget && (
        <CancelBookingModal
          venueName={cancelTarget.venue?.name || `ملعب #${cancelTarget.venue_id}`}
          bookingRef={getBookingRef(cancelTarget)}
          dateText={formatArabicDate(cancelTarget.date)}
          timeText={`${formatTime12(cancelTarget.start_time)} - ${formatTime12(cancelTarget.end_time)}`}
          refundText={
            cancelTarget.status === "confirmed" && cancelTarget.deposit_amount != null
              ? `${formatMoney(cancelTarget.deposit_amount)} ${CURRENCY_LABEL}`
              : null
          }
          submitting={cancelling}
          error={cancelError}
          onConfirm={handleConfirmCancel}
          onClose={closeCancel}
        />
      )}
    </section>
  );
}