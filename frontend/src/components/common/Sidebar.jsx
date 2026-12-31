//src/components/common/Sidebar.jsx
import { NavLink } from "react-router-dom";
import {
  Sparkles,
  BookOpen,
  History,
  Settings,
  LifeBuoy,
  ChevronLeft,
  ChevronRight,
  LayoutDashboardIcon,
  Users,
  ShieldAlert,
  ClipboardCheck,
  UserCog,
  LogOut,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import landing from "../../assets/images/landing.webp";
import { useSettingsStore } from "../../store/settingsStore";
import { useAuthStore } from "../../store/authStore";
import { useAuth } from "../../hooks/useAuth";
import { getThemeConfig } from "../../theme/themeConfig";

const studentNavItems = [
  { key: "nav.dashboard", icon: LayoutDashboardIcon, path: "/dashboard" },
  { key: "nav.empathyChat", icon: Sparkles, path: "/chat" },
  { key: "nav.skillProgress", icon: BookOpen, path: "/content" },
  { key: "nav.chatHistory", icon: History, path: "/history" },
  { key: "nav.support", icon: LifeBuoy, path: "/support" },
  { key: "nav.settings", icon: Settings, path: "/settings" },
];

const adminNavItems = [
  { key: "nav.dashboard", label: "Dashboard", icon: LayoutDashboardIcon, path: "/dashboard" },
  { key: "nav.adminUsers", label: "User Management", icon: Users, path: "/admin/users" },
  { key: "nav.adminSafety", label: "Safety Cases", icon: ShieldAlert, path: "/admin/safety" },
  { key: "nav.adminEvaluations", label: "Learning Evaluations", icon: ClipboardCheck, path: "/admin/evaluations" },
  { key: "nav.adminManagement", label: "Admin Management", icon: UserCog, path: "/admin/admins" },
];

export default function Sidebar() {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const user = useAuthStore((state) => state.user);
  const { logout } = useAuth();
  const theme = useSettingsStore((state) => state.theme);
  const themeConfig = getThemeConfig(theme);
  const isAdmin = user?.role === "admin";
  const navItems = isAdmin ? adminNavItems : studentNavItems;

  const links = navItems.map(({ key, label, icon: Icon, path }) => (
    <NavLink
      key={path}
      to={path}
      onClick={() => setMobileOpen(false)}
      className={({ isActive }) =>
        `app-sidebar__link flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group ${
          isActive
            ? "app-sidebar__link--active is-active font-semibold shadow-xs"
            : ""
        }`
      }
    >
      <Icon size={20} className="app-sidebar__icon flex-shrink-0" />
      {!collapsed && (
        <span className="app-sidebar__label text-sm font-medium">
          {label ? t(key, { defaultValue: label }) : t(key)}
        </span>
      )}
    </NavLink>
  ));

  return (
    <>
      <button
        type="button"
        className="sidebar-mobile-trigger"
        aria-label={t("nav.openNavigation")}
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen(true)}
      >
        <LayoutDashboardIcon size={19} />
      </button>
      {mobileOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label={t("nav.closeNavigation")}
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`app-sidebar relative flex flex-col h-screen text-white transition-all duration-300 ${
          collapsed ? "w-16" : "w-56"
        } ${mobileOpen ? "is-mobile-open" : ""}`}
        style={{ minWidth: collapsed ? "4rem" : "14rem" }}
      >
        {/* Logo Empathy Guru */}
        <div className="app-sidebar__logo-container flex items-center gap-3 px-4 py-5 border-b border-white/10">
          <div className="app-sidebar__logo-badge flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center shadow-lg">
            <img src={landing} alt="EmpathyGuru" className="w-7 h-7 object-contain" />
          </div>
          {!collapsed && (
            <span className="app-sidebar__brand text-lg font-bold tracking-wide text-white">
              EmpathyGuru
            </span>
          )}
        </div>

        {/* Nav Links*/}
        <nav className="app-sidebar__nav px-2 py-4 space-y-1">
          {links}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                logout();
              }}
              className="app-sidebar__link w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-left cursor-pointer"
            >
              <LogOut size={20} className="app-sidebar__icon flex-shrink-0" />
              {!collapsed && (
                <span className="app-sidebar__label text-sm font-medium">
                  {t("nav.logout", { defaultValue: "Logout" })}
                </span>
              )}
            </button>
          )}
        </nav>

        {/* Spacer pushes the collapse button down without growing the nav itself */}
        <div className="flex-1" />

        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="app-sidebar__collapse-btn absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full border border-white/20 flex items-center justify-center text-white/70 hover:text-white shadow-md z-10 transition-colors"
          aria-label={collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </aside>
    </>
  );
}
