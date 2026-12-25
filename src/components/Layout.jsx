import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { LayoutGroup, motion } from "framer-motion";
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  Heart,
  Home,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Sun,
  Target,
} from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/lib/AuthContext";
import { useAppStore } from "@/store/useAppStore";
import NotificationPermissionBanner from "@/components/NotificationPermissionBanner";
import AnimatedBackground from "@/components/AnimatedBackground";
import PageTransition from "@/components/PageTransition";
import BottomSheet from "@/components/BottomSheet";
import UnifiedCommandBar from "@/components/UnifiedCommandBar";
import { formatShortcut } from "@/lib/platform";

const primary = [
  ["/", "Home", Home],
  ["/calendar", "Calendar", CalendarDays],
  ["/goals", "Goals", Target],
];

// Clean 4-tab mobile navigation: Home, Calendar, Weekly, More
const mobilePrimary = [
  ["/", "Home", Home],
  ["/calendar", "Calendar", CalendarDays],
  ["/weekly", "Weekly", CalendarRange],
];

const more = [
  ["/weekly", "Weekly", CalendarRange],
  ["/notes", "Notes", NotebookPen],
  ["/partner", "Partner", Heart],
  ["/analytics", "Analytics", BarChart3],
  ["/settings", "Settings", Settings],
];

const mobileMore = [
  ["/goals", "Goals", Target],
  ["/notes", "Notes", NotebookPen],
  ["/partner", "Partner", Heart],
  ["/analytics", "Analytics", BarChart3],
  ["/settings", "Settings", Settings],
];

const MOBILE_MORE_PATHS = new Set(["/goals", "/notes", "/partner", "/analytics", "/settings", "/account", "/pricing"]);

const PAGE_TITLES = {
  "/": "ChronosFlow",
  "/calendar": "Calendar",
  "/goals": "Goals",
  "/weekly": "Weekly",
  "/notes": "Notes",
  "/partner": "Partner",
  "/analytics": "Analytics",
  "/settings": "Settings",
  "/account": "Account",
};

function NavItem({ item, mobile = false, collapsed = false, onNavigate }) {
  const [to, label, Icon] = item;
  return (
    <NavLink
      to={to}
      end={to === "/"}
      title={collapsed ? label : undefined}
      onClick={onNavigate}
      className={({ isActive }) =>
        mobile
          ? [
              "relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 px-1 text-[10.5px] font-medium transition-colors duration-200 group",
              isActive
                ? "text-[#6d28d9] dark:text-white"
                : "text-muted-foreground hover:text-foreground",
            ].join(" ")
          : [
              "cf-nl overflow-hidden whitespace-nowrap group",
              collapsed ? "w-10 h-10 min-h-0 mx-auto p-0 gap-0 justify-center" : "w-full",
              isActive ? "font-semibold" : "hover:bg-black/[0.04] dark:hover:bg-white/[0.05]",
            ].join(" ")
      }
    >
      {({ isActive }) => (
        <>
          {mobile && isActive && (
            <motion.span
              layoutId="cf-mobile-nav-pill"
              aria-hidden="true"
              transition={{ type: "spring", stiffness: 290, damping: 27, mass: 0.9 }}
              className="cf-mobile-nav-pill pointer-events-none absolute inset-0 rounded-full"
            />
          )}
          {!mobile && isActive && (
            <motion.span
              layoutId="cf-sidebar-active-pill"
              aria-hidden="true"
              transition={{ type: "spring", stiffness: 340, damping: 30, mass: 0.85 }}
              className="cf-nav-pill pointer-events-none absolute inset-0 rounded-[12px]"
            />
          )}
          <Icon
            className={`relative z-10 shrink-0 transition-transform duration-150 group-active:scale-[0.9] ${
              mobile ? "w-[19px] h-[19px]" : "w-[16px] h-[16px]"
            } ${
              isActive
                ? mobile
                  ? "text-[#7c3aed] dark:text-[#ddd6fe] scale-[1.08]"
                  : "scale-[1.04]"
                : "group-hover:scale-[1.04]"
            }`}
            strokeWidth={isActive ? 2 : 1.7}
          />
          {mobile ? (
            <span className="relative z-10 whitespace-nowrap leading-tight">{label}</span>
          ) : (
            !collapsed && (
              <span className="relative z-10 overflow-hidden whitespace-nowrap">
                {label}
              </span>
            )
          )}
        </>
      )}
    </NavLink>
  );
}

function getInitials(name, email) {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export default function Layout() {
  const { appliedTheme, setTheme } = useTheme();
  const toggleDarkLight = () => setTheme(appliedTheme === "dark" ? "light" : "dark");
  const { logout, user } = useAuth();
  const { userProfile, subscriptionStatus } = useAppStore();
  const [moreOpen, setMoreOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  useEffect(() => {
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
    try {
      localStorage.removeItem("cf_lang");
    } catch {
      // ignore storage errors
    }
  }, []);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("cf_sidebar_collapsed") === "1";
    } catch {
      return false;
    }
  });
  const [mobileNavHidden, setMobileNavHidden] = useState(false);
  const lastScrollY = useRef(0);
  const navigate = useNavigate();
  const location = useLocation();
  const mobileTitle = PAGE_TITLES[location.pathname] || "ChronosFlow";

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("cf_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Auto-hide mobile bottom nav when scrolling down, show on scroll up
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      if (moreOpen) {
        setMobileNavHidden(false);
        lastScrollY.current = y;
        return;
      }
      if (y <= 40) {
        setMobileNavHidden(false);
      } else if (y > lastScrollY.current + 8) {
        setMobileNavHidden(true);
      } else if (y < lastScrollY.current - 8) {
        setMobileNavHidden(false);
      }
      lastScrollY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [moreOpen]);

  // Cmd/Ctrl + D toggles theme (matches Stitch sidebar badge)
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        toggleDarkLight();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [appliedTheme]);

  useEffect(() => {
    const handler = (e) => {
      if (e?.detail) navigate(e.detail);
    };
    if (window.electronApp) {
      window.addEventListener("electron-navigate", handler);
    }
    return () => window.removeEventListener("electron-navigate", handler);
  }, [navigate]);

  const signOut = (e) => {
    e?.stopPropagation();
    if (window.confirm("Log out of ChronosFlow?")) logout();
  };

  const displayName = userProfile?.displayName || user?.displayName || user?.email?.split("@")[0] || "User";
  const initials = getInitials(displayName, user?.email);
  const planDisplay =
    subscriptionStatus?.status === "active"
      ? subscriptionStatus.plan === "monthly"
        ? "Spark"
        : subscriptionStatus.plan === "yearly"
        ? "Flow"
        : subscriptionStatus.plan
      : "Demo";
  const subLabel = subscriptionStatus
    ? `${planDisplay} · ${subscriptionStatus.days_remaining}d left`
    : "Demo · 3d left";

  const closeSheet = () => setMoreOpen(false);

  const isMoreRouteActive = MOBILE_MORE_PATHS.has(location.pathname);

  return (
    <div className="relative min-h-screen bg-transparent text-foreground">
      <AnimatedBackground />
      {/* Desktop Floating Glass Sidebar — Logo top, Nav vertically centered, Profile bottom */}
      <LayoutGroup id="desktop-nav">
      <aside
        className={`cf-sidebar-transition no-scrollbar fixed inset-y-6 start-5 z-30 hidden overflow-y-auto overflow-x-hidden will-change-[width] lg:flex lg:flex-col lg:justify-between ${
          collapsed ? "w-[64px]" : "w-[200px]"
        }`}
      >
        {/* Brand pinned at top */}
        <div
          className={`flex items-center gap-2.5 px-2 pt-0.5 overflow-hidden whitespace-nowrap shrink-0 ${
            collapsed ? "justify-center px-0" : ""
          }`}
        >
          <img
            src="/chronosflow-logo.png"
            alt="ChronosFlow"
            className="h-8 w-8 rounded-[9px] object-cover shrink-0"
          />
          <span
            className={`truncate text-[15px] font-heading font-semibold tracking-[-0.02em] text-foreground transition-[opacity,max-width] duration-200 ease-out ${
              collapsed ? "opacity-0 max-w-0 pointer-events-none" : "opacity-100 max-w-[140px]"
            }`}
          >
            ChronosFlow<span className="text-[var(--cf-mint)]">.</span>
          </span>
        </div>

        {/* Main Glass Nav Card centered vertically */}
        <div className="my-auto py-4">
          <div className={`cf-glass rounded-[22px] flex flex-col gap-0.5 ${collapsed ? "p-2 items-center" : "p-2"}`}>
            <nav className={`flex flex-col gap-0.5 ${collapsed ? "items-center" : "w-full"}`} aria-label="Main">
              {primary.map((item) => (
                <NavItem key={item[1]} item={item} collapsed={collapsed} />
              ))}
              {more.map((item) => (
                <NavItem key={item[1]} item={item} collapsed={collapsed} />
              ))}
            </nav>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleDarkLight}
              title={appliedTheme === "dark" ? "Switch to Light" : "Switch to Dark"}
              className={`cf-nl overflow-hidden whitespace-nowrap hover:bg-black/[0.04] dark:hover:bg-white/[0.05] ${
                collapsed ? "w-10 h-10 min-h-0 mx-auto p-0 gap-0 justify-center" : "w-full"
              }`}
            >
              {appliedTheme === "dark" ? (
                <Moon className="w-[16px] h-[16px] shrink-0" strokeWidth={1.7} />
              ) : (
                <Sun className="w-[16px] h-[16px] shrink-0" strokeWidth={1.7} />
              )}
              {!collapsed && (
                <span className="flex flex-1 items-center justify-between gap-2 overflow-hidden">
                  <span>{appliedTheme === "dark" ? "Dark" : "Light"}</span>
                  {formatShortcut("D") && (
                    <kbd dir="ltr" className="font-mono text-[10px] opacity-65">
                      {formatShortcut("D")}
                    </kbd>
                  )}
                </span>
              )}
            </button>

            {/* Collapse toggle */}
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={`cf-nl overflow-hidden whitespace-nowrap hover:bg-black/[0.04] dark:hover:bg-white/[0.05] ${
                collapsed ? "w-10 h-10 min-h-0 mx-auto p-0 gap-0 justify-center" : "w-full"
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="w-[16px] h-[16px] shrink-0" strokeWidth={1.7} />
              ) : (
                <PanelLeftClose className="w-[16px] h-[16px] shrink-0" strokeWidth={1.7} />
              )}
              {!collapsed && (
                <span className="overflow-hidden whitespace-nowrap">
                  Collapse
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Detached Floating Account Pill pinned at bottom */}
        <div className="cf-glass rounded-[18px] p-1.5 flex items-center justify-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => navigate("/account")}
            title={`${displayName} (${subLabel})`}
            className="flex flex-1 min-w-0 items-center justify-center gap-2 rounded-[12px] px-2 py-2 text-[12px] text-muted-foreground hover:text-foreground hover:bg-black/[0.04] dark:hover:bg-white/[0.05] active:scale-[0.97] transition-[color,background-color,transform] duration-150"
          >
            {userProfile?.profilePicture || user?.profilePicture ? (
              <img
                src={userProfile?.profilePicture || user?.profilePicture}
                alt={displayName}
                className="h-7 w-7 rounded-full object-cover ring-1 ring-[#8B5CF6]/40 shrink-0"
              />
            ) : (
              <span
                className="h-2.5 w-2.5 rounded-full bg-[#a855f7] shadow-[0_0_8px_rgba(168,85,247,0.85)] shrink-0"
                aria-hidden="true"
              />
            )}
            <span
              className={`truncate font-medium text-foreground/90 transition-[opacity,max-width] duration-200 ${
                collapsed ? "opacity-0 max-w-0 pointer-events-none" : "opacity-100 max-w-[92px]"
              }`}
            >
              {displayName}
            </span>
            {!collapsed && (
              <span dir="ltr" className="text-[11px] font-semibold text-[#7c3aed] dark:text-[#c4b5fd] tabular-nums shrink-0">
                {subscriptionStatus?.days_remaining ?? 3}d
              </span>
            )}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={signOut}
              aria-label="Log out"
              className="rounded-[10px] p-1.5 text-muted-foreground/75 hover:text-destructive hover:bg-destructive/10 active:scale-[0.94] transition-[color,background-color,transform] duration-150 shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </aside>
      </LayoutGroup>

      {/* Mobile Compact Top App Bar */}
      <header
        className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--cf-border-subtle)] bg-[var(--cf-sidebar)]/95 backdrop-blur px-4 pb-2.5 lg:hidden"
        style={{ paddingTop: "max(0.625rem, env(safe-area-inset-top))" }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/chronosflow-logo.png"
            alt="ChronosFlow"
            className="h-7 w-7 rounded-[8px] object-cover shrink-0"
          />
          <span className="truncate font-heading text-[16px] font-semibold tracking-tight text-foreground">
            {mobileTitle}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleDarkLight}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] text-muted-foreground hover:text-foreground transition-colors"
          >
            {appliedTheme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => navigate("/account")}
            aria-label="Open account and plans"
            className="flex h-8 items-center gap-1.5 rounded-full border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-0.5 pe-2.5 text-[11px] font-medium text-foreground"
          >
            {userProfile?.profilePicture || user?.profilePicture ? (
              <img
                src={userProfile?.profilePicture || user?.profilePicture}
                alt={displayName}
                className="h-6 w-6 rounded-full object-cover shrink-0"
              />
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--cf-mint)] text-[10px] font-bold text-[var(--cf-mint-ink)]">
                {initials}
              </span>
            )}
            <span dir="ltr" className="font-mono text-muted-foreground tabular-nums">
              {subscriptionStatus?.days_remaining ?? 3}d
            </span>
          </button>
        </div>
      </header>

      {/* Main Content — glides smoothly with padding only (no inline override!) */}
      <main
        className={`cf-main-transition relative z-10 w-full px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 lg:py-5 lg:pe-8 ${
          collapsed ? "lg:ps-[100px]" : "lg:ps-[240px]"
        }`}
      >
        <div className="mx-auto max-w-[1140px]">
          <NotificationPermissionBanner />
          <PageTransition />
        </div>
      </main>

      {/* Floating Mobile Quick-Add (+) FAB above right edge of tab bar */}
      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        aria-label="Quick add task"
        className={`cf-btn-violet fixed end-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex h-12 w-12 items-center justify-center rounded-full p-0 transition-[transform,opacity] duration-200 ease-out lg:hidden ${
          mobileNavHidden ? "translate-y-6 opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
        }`}
      >
        <Plus className="w-5 h-5" strokeWidth={2.2} />
      </button>

      {/* Mobile 4-Tab Floating Glass Capsule Bar (Home · Calendar · Weekly · More) */}
      <LayoutGroup id="mobile-nav">
        <nav
          className={`cf-glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-1 rounded-full p-1.5 transition-transform duration-200 ease-out lg:hidden ${
            mobileNavHidden ? "translate-y-[140%]" : "translate-y-0"
          }`}
          aria-label="Mobile navigation"
        >
          {mobilePrimary.map((item) => (
            <NavItem key={item[1]} item={item} mobile />
          ))}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 px-1 text-[10.5px] font-medium transition-colors duration-200 group ${
              moreOpen || isMoreRouteActive ? "text-[#6d28d9] dark:text-white" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {(moreOpen || isMoreRouteActive) && (
              <motion.span
                layoutId="cf-mobile-nav-pill"
                aria-hidden="true"
                transition={{ type: "spring", stiffness: 290, damping: 27, mass: 0.9 }}
                className="cf-mobile-nav-pill pointer-events-none absolute inset-0 rounded-full"
              />
            )}
            <Menu
              className={`relative z-10 w-[19px] h-[19px] transition-transform duration-150 group-active:scale-[0.9] ${
                moreOpen || isMoreRouteActive ? "text-[#7c3aed] dark:text-[#ddd6fe] scale-[1.08]" : ""
              }`}
              strokeWidth={moreOpen || isMoreRouteActive ? 2 : 1.7}
            />
            <span className="relative z-10 whitespace-nowrap leading-tight">More</span>
          </button>
        </nav>
      </LayoutGroup>

      {/* Drag-to-Close Mobile More Bottom Sheet */}
      <BottomSheet open={moreOpen} onClose={closeSheet} title="More">
        <div className="grid grid-cols-2 gap-2">
          {mobileMore.map(([to, label, Icon]) => {
            const active = location.pathname === to;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  closeSheet();
                  navigate(to);
                }}
                className={`flex min-h-[48px] items-center gap-3 rounded-[14px] border px-3.5 text-[13.5px] font-medium active:scale-[0.97] transition-[background-color,border-color,transform] duration-150 ${
                  active
                    ? "border-[#8B5CF6]/45 bg-[#8B5CF6]/15 text-[#6d28d9] dark:text-white"
                    : "border-black/[0.06] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.03] text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.7} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 pt-3 border-t border-[var(--cf-border-subtle)] flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              closeSheet();
              navigate("/account");
            }}
            className="flex min-h-[44px] flex-1 items-center justify-center rounded-[12px] bg-[#8B5CF6]/14 text-[12.5px] font-medium text-[#6d28d9] dark:text-[#ddd6fe] active:scale-[0.97]"
          >
            Account
          </button>
          <button
            type="button"
            onClick={toggleDarkLight}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-black/[0.04] dark:bg-white/[0.06] text-[12.5px] text-foreground active:scale-[0.97]"
          >
            {appliedTheme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>Theme</span>
          </button>
          <button
            type="button"
            onClick={signOut}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-destructive/10 text-[12.5px] font-medium text-destructive active:scale-[0.97]"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out</span>
          </button>
        </div>
      </BottomSheet>

      {/* Drag-to-Close Mobile Quick-Add Bottom Sheet */}
      <BottomSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} title="Quick add">
        <UnifiedCommandBar
          autoFocus
          onSubmitted={() => setQuickAddOpen(false)}
        />
      </BottomSheet>
    </div>
  );
}
