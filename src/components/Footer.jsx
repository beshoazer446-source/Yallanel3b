import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpLeft,
  CalendarCheck,
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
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
      <div className="footer-glow" aria-hidden="true" />

      <div className="footer-container">
        {/* العمود الأول: الهوية والرسالة */}
        <div className="footer-brand">
          <Link to="/" className="footer-logo">
            <span className="footer-logo-badge">
              <Trophy size={18} strokeWidth={2.2} />
            </span>
            <span>يلا نلعب</span>
            <span className="footer-tag-pill">Yallaneel3b</span>
          </Link>

          <p className="footer-tagline">
            منصتك الأسهل لحجز ملاعب كرة القدم أونلاين وتنظيم الماتشات مع أصحابك،
            بدفع إلكتروني مباشر وتأكيد فوري من غير ورق ولا صور تحويل.
          </p>

          <div className="footer-badges">
            <span className="footer-badge">
              <Sparkles size={14} />
              دفع أونلاين عبر Paymob
            </span>
            <span className="footer-badge">
              <ShieldCheck size={14} />
              ملاعب معتمدة ومراجعة
            </span>
          </div>
        </div>

        {/* العمود الثاني: روابط سريعة ديناميكية حسب الدور */}
        <div className="footer-links">
          <h4>روابط سريعة</h4>
          <ul>
            <li>
              <Link to="/">
                <span>الرئيسية</span>
                <ArrowUpLeft size={15} />
              </Link>
            </li>
            <li>
              <Link to="/venues">
                <span>استكشف الملاعب</span>
                <ArrowUpLeft size={15} />
              </Link>
            </li>

            {!user ? (
              <>
                <li>
                  <Link to="/login">
                    <span>تسجيل الدخول</span>
                    <ArrowUpLeft size={15} />
                  </Link>
                </li>
                <li>
                  <Link to="/register">
                    <span>إنشاء حساب</span>
                    <ArrowUpLeft size={15} />
                  </Link>
                </li>
              </>
            ) : isOwner ? (
              <>
                <li>
                  <Link to="/owner/dashboard">
                    <span>لوحة تحكم المالك</span>
                    <ArrowUpLeft size={15} />
                  </Link>
                </li>
                <li>
                  <Link to="/owner/venues">
                    <span>ملاعبي</span>
                    <ArrowUpLeft size={15} />
                  </Link>
                </li>
                <li>
                  <Link to="/owner/bookings">
                    <span>حجوزات الملاعب</span>
                    <ArrowUpLeft size={15} />
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link to="/my-bookings">
                    <span>حجوزاتي</span>
                    <ArrowUpLeft size={15} />
                  </Link>
                </li>
                <li>
                  <Link to="/profile">
                    <span>الملف الشخصي</span>
                    <ArrowUpLeft size={15} />
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>

        {/* العمود الثالث: كارت أكشن سريع بأسلوب كروي */}
        <div className="footer-cta-card">
          <div className="footer-cta-head">
            <MapPin size={18} className="footer-cta-icon" />
            <span>جاهز للماتش الجاي؟</span>
          </div>
          <p>
            {!user
              ? 'اختار الملعب، حدّد الميعاد، وادفع العربون أونلاين في ثواني.'
              : isOwner
                ? 'تابع حجوزات ملاعبك وأرباحك لحظة بلحظة من لوحة التحكم.'
                : 'راجع مواعيد حجوزاتك المؤكدة أو احجز ملعب جديد لفريقك.'}
          </p>

          {!user ? (
            <Link to="/venues" className="footer-cta-btn">
              <CalendarCheck size={17} />
              <span>احجز ملعبك دلوقتي</span>
            </Link>
          ) : isOwner ? (
            <Link to="/owner/dashboard" className="footer-cta-btn">
              <LayoutDashboard size={17} />
              <span>افتح لوحة التحكم</span>
            </Link>
          ) : (
            <Link to="/my-bookings" className="footer-cta-btn">
              <CalendarCheck size={17} />
              <span>شوف حجوزاتي</span>
            </Link>
          )}
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-bottom-inner">
          <p>© {new Date().getFullYear()} يلا نلعب. جميع الحقوق محفوظة.</p>
          <span className="footer-credit">
           · مصمم لتجربة لعب أسرع وأوضح
          </span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;