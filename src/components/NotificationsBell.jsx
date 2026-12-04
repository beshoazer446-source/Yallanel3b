import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import "./NotificationsBell.css";

let notificationChannelSequence = 0;

function formatTime(createdAt) {
  const diffMinutes = Math.floor((Date.now() - new Date(createdAt)) / 60000);

  if (diffMinutes < 1) return "الآن";
  if (diffMinutes < 60) return `منذ ${diffMinutes} دقيقة`;

  const hours = Math.floor(diffMinutes / 60);
  if (hours < 24) return `منذ ${hours} ساعة`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `منذ ${days} يوم`;

  return new Intl.DateTimeFormat("ar-EG", {
    day: "numeric",
    month: "short",
  }).format(new Date(createdAt));
}

export default function NotificationsBell({ userId, showLabel = false }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const wrapperRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (!userId) return;

    setLoading(true);
    setError("");

    try {
      const [notificationsResult, unreadResult] = await Promise.all([
        supabase
          .from("notifications")
          .select(
            "id, title, body, type, is_read, created_at, booking_id, venue_id",
          )
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(20),

        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("is_read", false),
      ]);

      if (notificationsResult.error) throw notificationsResult.error;
      if (unreadResult.error) throw unreadResult.error;

      setItems(notificationsResult.data ?? []);
      setUnreadCount(unreadResult.count ?? 0);
    } catch (loadError) {
      console.error(loadError);
      setError("تعذر تحميل الإشعارات.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!userId) return undefined;

    notificationChannelSequence += 1;
    const channel = supabase
      .channel(`notifications:${userId}:${notificationChannelSequence}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => void loadNotifications(),
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => void loadNotifications(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadNotifications, userId]);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  async function markAsRead(notification) {
    if (notification.is_read) return;

    const { error: updateError } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notification.id)
      .eq("user_id", userId);

    if (updateError) {
      console.error(updateError);
      setError("تعذر تحديث الإشعار.");
      return;
    }

    setItems((current) =>
      current.map((item) =>
        item.id === notification.id ? { ...item, is_read: true } : item,
      ),
    );
    setUnreadCount((count) => Math.max(0, count - 1));
  }

  return (
    <div className="notifications-bell" ref={wrapperRef}>
      <button
        type="button"
        className="notifications-bell-trigger"
        onClick={() => setOpen((value) => !value)}
        aria-label={
          unreadCount ? `الإشعارات، ${unreadCount} غير مقروءة` : "الإشعارات"
        }
        aria-expanded={open}
      >
        <Bell size={19} aria-hidden="true" />
        {showLabel && <span>الإشعارات</span>}
        {unreadCount > 0 && (
          <span className="notifications-badge" aria-hidden="true">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section className="notifications-popover" aria-label="الإشعارات">
          <header className="notifications-header">
            <h2>الإشعارات</h2>
            {unreadCount > 0 && <span>{unreadCount} غير مقروءة</span>}
          </header>

          <div className="notifications-list">
            {loading && (
              <p className="notifications-state">جارٍ تحميل الإشعارات...</p>
            )}

            {!loading && error && (
              <button
                type="button"
                className="notifications-retry"
                onClick={() => void loadNotifications()}
              >
                {error} حاول مرة أخرى
              </button>
            )}

            {!loading && !error && items.length === 0 && (
              <p className="notifications-state">لا توجد إشعارات حتى الآن</p>
            )}

            {!loading &&
              !error &&
              items.map((notification) => (
                <button
                  type="button"
                  key={notification.id}
                  className={`notification-item${
                    notification.is_read ? "" : " is-unread"
                  }`}
                  onClick={() => void markAsRead(notification)}
                >
                  <span className="notification-item-content">
                    <strong>{notification.title}</strong>
                    {notification.body && <span>{notification.body}</span>}
                    <time dateTime={notification.created_at}>
                      {formatTime(notification.created_at)}
                    </time>
                  </span>

                  {!notification.is_read && (
                    <span className="notification-unread-dot" />
                  )}
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
