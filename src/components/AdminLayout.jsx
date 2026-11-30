import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Building2,
  CalendarCheck,
  Wallet,
  LogOut,
  Menu,
  X,
} from "lucide-react";

const navItems = [
  {
    to: "/admin/dashboard",
    label: "نظرة عامة",
    icon: LayoutDashboard,
  },
  {
    to: "/admin/users",
    label: "المستخدمون",
    icon: Users,
  },
  {
    to: "/admin/venues",
    label: "اعتماد الملاعب",
    icon: Building2,
  },
  {
    to: "/admin/bookings",
    label: "الحجوزات",
    icon: CalendarCheck,
  },
  {
    to: "/admin/withdrawals",
    label: "طلبات السحب",
    icon: Wallet,
  },
];

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    navigate("/login", { replace: true });
  }

  return (
    <div
      dir="rtl"
      style={{
        minHeight: "100vh",
        display: "flex",
        backgroundColor: "#0b1411",
        color: "#f8fafc",
        fontFamily: "inherit",
      }}
    >
      {/* Sidebar */}
      <aside
        style={{
          width: "260px",
          backgroundColor: "#0f1c17",
          borderLeft: "1px solid rgba(245, 185, 33, 0.18)",
          padding: "24px 16px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "sticky",
          top: 0,
          height: "100vh",
          flexShrink: 0,
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 8px 20px",
              borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
              marginBottom: "20px",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "1.15rem",
                  fontWeight: 700,
                  color: "#f5b921",
                }}
              >
                يلا نلعب · Admin
              </div>
              <div
                style={{
                  fontSize: "0.8rem",
                  color: "#94a3b8",
                  marginTop: "2px",
                }}
              >
                لوحة رقابة السوبر أدمن
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="تبديل القائمة"
              style={{
                background: "#123524",
                color: "#f8fafc",
                border: "1px solid rgba(245, 185, 33, 0.25)",
                borderRadius: "8px",
                padding: "6px",
                cursor: "pointer",
                display: "none",
              }}
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>

          <nav style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                style={({ isActive }) => ({
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "12px 14px",
                  borderRadius: "10px",
                  textDecoration: "none",
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? "#0b1411" : "#e2e8f0",
                  backgroundColor: isActive ? "#f5b921" : "transparent",
                  transition: "all 0.2s ease",
                })}
              >
                <Icon size={19} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div
          style={{
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            paddingTop: "16px",
          }}
        >
          <button
            type="button"
            onClick={handleLogout}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "10px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(239, 68, 68, 0.35)",
              backgroundColor: "rgba(239, 68, 68, 0.1)",
              color: "#fca5a5",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            <LogOut size={18} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        style={{
          flex: 1,
          minWidth: 0,
          padding: "28px",
          backgroundColor: "#0b1411",
        }}
      >
        <Outlet />
      </main>
    </div>
  );
}