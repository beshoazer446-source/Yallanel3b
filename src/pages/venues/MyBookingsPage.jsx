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
import { useAuth } from "../../context/useAuth";
import { cancelBooking, getUserBookings } from "../../services/bookingsService";

const statusLabels = {
  pending: "بانتظار التأكيد",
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

function statusColor(status) {
  if (status === "confirmed") return "#f5b921";
  if (status === "pending") return "#38bdf8";
  return "#f87171";
}

function statusStripe(status) {
  if (status === "confirmed") {
    return "linear-gradient(90deg, #f5b921 0%, #16a34a 100%)";
  }
  if (status === "pending") {
    return "linear-gradient(90deg, #38bdf8 0%, #0284c7 100%)";
  }
  return "linear-gradient(90deg, #ef4444 0%, #991b1b 100%)";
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

export default function MyBookingsPage() {
  const { user } = useAuth();
  const location = useLocation();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const [actionSuccess, setActionSuccess] = useState("");
  const [filterTab, setFilterTab] = useState("all"); // "all" | "confirmed" | "pending" | "cancelled"
  const [sortOrder, setSortOrder] = useState("asc"); // "asc" | "desc"

  const loadBookings = useCallback(async () => {
    if (!user?.id) return;
    try {
      const result = await getUserBookings(user.id);
      setBookings(Array.isArray(result) ? result : []);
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

  async function handleCancel(bookingId) {
    const confirmed = window.confirm(
      "هل أنت متأكد من رغبتك في إلغاء هذا الحجز؟ سيتم تحديث حالة الحجز للملعب فورًا."
    );
    if (!confirmed) return;

    setCancellingId(bookingId);
    setError("");
    setActionSuccess("");

    try {
      await cancelBooking(bookingId, user.id);
      setActionSuccess("تم إلغاء الحجز بنجاح عبر المنصة.");
      await loadBookings();
    } catch (cancelError) {
      setError(cancelError.message || "تعذر إلغاء الحجز.");
    } finally {
      setCancellingId(null);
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
      "مباراتك القادمة على يلا نلعب!",
      `رقم الحجز: ${getBookingRef(booking)}`,
      `الملعب: ${venueName}`,
      `التاريخ: ${booking.date}`,
      `التوقيت: ${timeFormatted}`,
      remaining ? `المتبقي للدفع في الملعب: ${remaining}` : "",
      booking.venue?.maps_url ? `الموقع: ${booking.venue.maps_url}` : "",
      "الحجز مؤكد وجاهز.",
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
        paddingTop: 32,
        paddingBottom: 68,
        maxWidth: 920,
      }}
    >
      {/* الهيدر الرئيسي */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 14,
          flexWrap: "wrap",
          padding: "20px 24px",
          borderRadius: 18,
          background: "linear-gradient(135deg, #123524 0%, #0d1d16 100%)",
          border: "1px solid rgba(245, 185, 33, 0.25)",
        }}
      >
        <div>
          <span
            style={{
              display: "inline-block",
              fontSize: 11,
              fontWeight: 700,
              color: "#f5b921",
              background: "rgba(245, 185, 33, 0.12)",
              border: "1px solid rgba(245, 185, 33, 0.28)",
              padding: "3px 10px",
              borderRadius: 999,
              marginBottom: 8,
            }}
          >
            سجل مبارياتك وتذاكر الحجز
          </span>
          <h1
            style={{
              color: "#ffffff",
              fontSize: 26,
              fontWeight: 800,
              margin: 0,
            }}
          >
            حجوزاتي
          </h1>
          <p style={{ color: "#b7ccc2", fontSize: 14, margin: "4px 0 0" }}>
            متابعة مواعيد مبارياتك، تفاصيل العربون الأونلاين، والمتبقي في الملعب
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          style={{
            color: "#f5b921",
            borderColor: "rgba(245, 185, 33, 0.45)",
            background: "rgba(11, 20, 17, 0.65)",
            fontSize: 13,
            padding: "9px 16px",
            borderRadius: 10,
            fontWeight: 700,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
          }}
          onClick={() => void loadBookings()}
        >
          <RefreshCw size={17} /> تحديث الحالة
        </button>
      </div>

      {/* إحصائيات سريعة */}
      {!loading && bookings.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 12,
            marginTop: 16,
          }}
        >
          <div
            style={{
              padding: "14px 18px",
              borderRadius: 14,
              background: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          >
            <span style={{ fontSize: 12, color: "var(--text-muted)", display: "block" }}>
              إجمالي الحجوزات
            </span>
            <strong style={{ fontSize: 22, color: "#f5b921" }}>{stats.total}</strong>
          </div>

          <div
            style={{
              padding: "14px 18px",
              borderRadius: 14,
              background: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          >
            <span style={{ fontSize: 12, color: "var(--text-muted)", display: "block" }}>
              المباريات المؤكدة
            </span>
            <strong style={{ fontSize: 22, color: "#22c55e" }}>{stats.confirmed}</strong>
          </div>

          <div
            style={{
              padding: "14px 18px",
              borderRadius: 14,
              background: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          >
            <span style={{ fontSize: 12, color: "var(--text-muted)", display: "block" }}>
              الملغية أو المرفوضة
            </span>
            <strong style={{ fontSize: 22, color: "#f87171" }}>{stats.cancelled}</strong>
          </div>
        </div>
      )}

      {/* تنبيه الحماية والخصوصية */}
      <div
        style={{
          marginTop: 14,
          padding: "11px 16px",
          borderRadius: 12,
          background: "rgba(18, 53, 36, 0.35)",
          border: "1px solid rgba(245, 185, 33, 0.35)",
          fontSize: 12.5,
          color: "var(--text-strong)",
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <ShieldCheck size={19} style={{ color: "#f5b921", flexShrink: 0 }} />
        <span>
          <strong>حماية وخصوصية:</strong> دفع العربون وتأكيد الحجز وإدارته يتم أونلاين عبر المنصة مباشرة لضمان وضوح المواعيد وأمان الطرفين.
        </span>
      </div>

      {location.state?.bookingCreated && (
        <p
          role="status"
          style={{
            marginTop: 12,
            color: "#22c55e",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <CircleCheckBig size={18} /> تم تسجيل الحجز بنجاح وهو ظاهر في قائمتك بالأسفل.
        </p>
      )}

      {actionSuccess && (
        <p
          role="status"
          style={{
            marginTop: 12,
            color: "#22c55e",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <CircleCheckBig size={18} /> {actionSuccess}
        </p>
      )}

      {error && (
        <p role="alert" style={{ marginTop: 12, color: "#f87171", fontWeight: 700 }}>
          {error}
        </p>
      )}

      {/* تبويبات الفلترة + زر الترتيب حسب رقم الحجز */}
      {!loading && bookings.length > 0 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            marginTop: 20,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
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
                    padding: "8px 16px",
                    borderRadius: 999,
                    fontSize: 13,
                    fontWeight: 800,
                    cursor: "pointer",
                    transition: "all 0.18s ease",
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
              gap: 8,
              padding: "8px 14px",
              borderRadius: 10,
              border: "1px solid rgba(245, 185, 33, 0.35)",
              background: "#123524",
              color: "#f5b921",
              fontSize: 12.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <ArrowDownUp size={15} />
            <span>
              {sortOrder === "asc"
                ? "الترتيب برقم الحجز: تصاعدي"
                : "الترتيب برقم الحجز: تنازلي"}
            </span>
          </button>
        </div>
      )}

      {loading ? (
        <p style={{ padding: 36, textAlign: "center", color: "var(--text-muted)" }}>
          جاري تحميل حجوزاتك...
        </p>
      ) : bookings.length === 0 ? (
        <div
          className="card"
          style={{
            padding: 40,
            marginTop: 20,
            textAlign: "center",
            borderRadius: 18,
            border: "1px solid var(--border)",
          }}
        >
          <MapPin size={38} color="#f5b921" aria-hidden="true" />
          <h2 style={{ fontSize: 19, marginTop: 12, color: "var(--text-strong)" }}>
            ليس لديك أي حجوزات حتى الآن
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: 14, marginTop: 6 }}>
            اختار ملعبك، حدّد الموعد، وادفع العربون أونلاين عشان تبدأ ماتشك.
          </p>
          <Link
            to="/venues"
            className="btn btn-primary"
            style={{ marginTop: 18, display: "inline-block" }}
          >
            اكتشف الملاعب المتاحة
          </Link>
        </div>
      ) : sortedAndFilteredBookings.length === 0 ? (
        <div
          className="card"
          style={{
            padding: 30,
            marginTop: 20,
            textAlign: "center",
            borderRadius: 16,
            border: "1px solid var(--border)",
          }}
        >
          <p style={{ color: "var(--text-muted)", margin: 0 }}>
            لا توجد حجوزات في هذا التبويب.
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 18, marginTop: 18 }}>
          {sortedAndFilteredBookings.map((booking) => {
            const bookingRef = getBookingRef(booking);
            const remainingAmount =
              booking.price != null && booking.deposit_amount != null
                ? booking.price - booking.deposit_amount
                : null;

            return (
              <article
                key={booking.id}
                className="card"
                style={{
                  borderRadius: 18,
                  border: "1px solid rgba(245, 185, 33, 0.2)",
                  boxShadow: "0 14px 32px rgba(0, 0, 0, 0.28)",
                  background: "var(--surface)",
                  overflow: "hidden",
                }}
              >
                {/* شريط علوي يعكس حالة التذكرة */}
                <div
                  style={{
                    height: 4,
                    width: "100%",
                    background: statusStripe(booking.status),
                  }}
                />

                <div style={{ padding: 22 }}>
                  {/* رأس الكارت */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 14,
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          flexWrap: "wrap",
                        }}
                      >
                        <h2
                          style={{
                            fontSize: 19,
                            color: "var(--text-strong)",
                            fontWeight: 800,
                            margin: 0,
                          }}
                        >
                          {booking.venue?.name || `الملعب #${booking.venue_id}`}
                        </h2>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            padding: "3px 9px",
                            borderRadius: 7,
                            background: "#123524",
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
                            fontSize: 13,
                            margin: "6px 0 0",
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                          }}
                        >
                          <MapPinned size={15} style={{ color: "#f5b921" }} />
                          <span>{booking.venue.address}</span>
                        </p>
                      )}
                    </div>

                    <span
                      style={{
                        color: statusColor(booking.status),
                        background:
                          booking.status === "confirmed"
                            ? "rgba(245, 185, 33, 0.12)"
                            : booking.status === "pending"
                              ? "rgba(56, 189, 248, 0.12)"
                              : "rgba(239, 68, 68, 0.14)",
                        border: `1px solid ${statusColor(booking.status)}44`,
                        padding: "6px 14px",
                        borderRadius: 999,
                        fontSize: 12.5,
                        fontWeight: 800,
                      }}
                    >
                      {statusLabels[booking.status] || booking.status}
                    </span>
                  </div>

                  {/* شبكة بيانات المباراة والمبالغ */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                      gap: 12,
                      marginTop: 18,
                      padding: 16,
                      borderRadius: 14,
                      background: "rgba(11, 20, 17, 0.45)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <CalendarDays size={13} style={{ color: "#f5b921" }} />
                        تاريخ المباراة
                      </span>
                      <strong
                        style={{
                          fontSize: 14,
                          color: "var(--text-strong)",
                          display: "block",
                          marginTop: 4,
                        }}
                      >
                        {formatArabicDate(booking.date)}
                      </strong>
                    </div>

                    <div>
                      <span
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <Clock size={13} style={{ color: "#f5b921" }} />
                        توقيت المباراة
                      </span>
                      <strong
                        style={{
                          fontSize: 14,
                          color: "var(--text-strong)",
                          display: "block",
                          marginTop: 4,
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
                            fontSize: 12,
                            color: "var(--text-muted)",
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                          }}
                        >
                          <Coins size={13} style={{ color: "#f5b921" }} />
                          السعر الإجمالي
                        </span>
                        <strong
                          style={{
                            fontSize: 14,
                            color: "var(--text-strong)",
                            display: "block",
                            marginTop: 4,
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
                            fontSize: 12,
                            color: "var(--text-muted)",
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                          }}
                        >
                          <Wallet size={13} style={{ color: "#f5b921" }} />
                          المتبقي للدفع في الملعب
                        </span>
                        <strong
                          style={{
                            fontSize: 14,
                            color: "#f5b921",
                            display: "block",
                            marginTop: 4,
                          }}
                        >
                          {remainingAmount} جنيه
                        </strong>
                      </div>
                    )}
                  </div>

                  {/* أزرار الإجراءات والمشاركة */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      marginTop: 18,
                      paddingTop: 14,
                      borderTop: "1px solid var(--border)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        gap: 10,
                        flexWrap: "wrap",
                        alignItems: "center",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => void handleShare(booking)}
                        style={{
                          fontSize: 13,
                          padding: "8px 14px",
                          borderRadius: 10,
                          border: "1px solid rgba(37, 211, 102, 0.45)",
                          background: "rgba(37, 211, 102, 0.12)",
                          color: "#4ade80",
                          fontWeight: 700,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 7,
                          cursor: "pointer",
                        }}
                      >
                        <Share2 size={16} />
                        <span>مشاركة تفاصيل المباراة</span>
                      </button>

                      {booking.venue?.maps_url && (
                        <a
                          href={booking.venue.maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline"
                          style={{
                            fontSize: 13,
                            padding: "8px 14px",
                            borderRadius: 10,
                            color: "var(--text-strong)",
                          }}
                        >
                          الاتجاهات
                        </a>
                      )}

                      <Link
                        to={`/venues/${booking.venue_id}`}
                        style={{
                          fontSize: 13,
                          color: "#f5b921",
                          fontWeight: 600,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "6px 8px",
                          textDecoration: "none",
                        }}
                      >
                        <MapPin size={15} aria-hidden="true" />
                        <span>تفاصيل الملعب</span>
                      </Link>
                    </div>

                    {booking.status === "pending" && (
                      <button
                        type="button"
                        disabled={cancellingId === booking.id}
                        onClick={() => void handleCancel(booking.id)}
                        style={{
                          fontSize: 12.5,
                          padding: "8px 14px",
                          borderRadius: 10,
                          border: "1px solid rgba(248, 113, 113, 0.4)",
                          background: "rgba(239, 68, 68, 0.12)",
                          color: "#fca5a5",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {cancellingId === booking.id
                          ? "جاري الإلغاء..."
                          : "إلغاء الحجز"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}