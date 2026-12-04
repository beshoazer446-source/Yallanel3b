import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import './Footer.css';

const Footer = () => {
  const { user, profile } = useAuth();
  const isOwner =
    user?.user_metadata?.role === 'owner' ||
    profile?.role === 'owner' ||
    profile?.is_owner === true;

  return (
    <footer className="footer" dir="rtl">
      <div className="footer-container">
        <div className="footer-brand">
          <Link to="/" className="footer-logo">
            <img src="/logo.svg" alt="يلا نلعب" className="footer-logo-img" />
          </Link>
          <p className="footer-tagline">
            احجز ملعبك ونظّم ماتشاتك بسهولة.
          </p>
          <span className="footer-copy">
            © {new Date().getFullYear()} يلا نلعب
          </span>
        </div>

        <nav className="footer-nav" aria-label="روابط سريعة">
          <Link to="/">الرئيسية</Link>
          <Link to="/venues">الملاعب</Link>

          {!user ? (
            <>
              <Link to="/login">دخول</Link>
              <Link to="/register">حساب جديد</Link>
            </>
          ) : isOwner ? (
            <>
              <Link to="/owner/dashboard">لوحة التحكم</Link>
              <Link to="/owner/bookings">الحجوزات</Link>
            </>
          ) : (
            <>
              <Link to="/my-bookings">حجوزاتي</Link>
              <Link to="/profile">حسابي</Link>
            </>
          )}
        </nav>

        <div className="footer-action">
          {!user ? (
            <Link to="/venues" className="footer-cta-btn">
              <CalendarCheck size={16} />
              <span>احجز الآن</span>
            </Link>
          ) : isOwner ? (
            <Link to="/owner/dashboard" className="footer-cta-btn">
              <LayoutDashboard size={16} />
              <span>لوحة المالك</span>
            </Link>
          ) : (
            <Link to="/venues" className="footer-cta-btn">
              <CalendarCheck size={16} />
              <span>احجز ملعب</span>
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
};

export default Footer;