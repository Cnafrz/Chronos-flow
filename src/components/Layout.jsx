import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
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
  Settings,
  Sun,
  Target,
} from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/lib/AuthContext";
import { useAppStore } from "@/store/useAppStore";
import NotificationPermissionBanner from "@/components/NotificationPermissionBanner";
import AnimatedBackground from "@/components/AnimatedBackground";
import { formatShortcut } from "@/lib/platform";

const primary = [
  ["/", "Home", Home],
  ["/calendar", "Calendar", CalendarDays],
  ["/goals", "Goals", Target],
];

const mobilePrimary = [
  ["/", "Home", Home],
  ["/calendar", "Calendar", CalendarDays],
  ["/goals", "Goals", Target],
  ["/weekly", "Weekly", CalendarRange],
];

const more = [
  ["/weekly", "Weekly", CalendarRange],
  ["/notes", "Notes", NotebookPen],
  ["/partner", "Partner", Heart],
  ["/analytics", "Analytics", BarChart3],
  ["/settings", "Settings", Settings],
];

const mobileMore = more.filter(([to]) => to !== "/weekly");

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
        [
          "flex items-center transition-colors duration-150 overflow-hidden whitespace-nowrap",
          mobile
            ? "flex-col gap-1 rounded-[10px] px-2.5 py-1.5 text-[11px] font-medium"
            : "h-9 rounded-[10px] ps-[12px] pe-2.5 gap-3 text-[13px] font-medium",
          isActive
            ? mobile
              ? "bg-[var(--cf-surface-2)] text-[var(--cf-mint)] font-medium"
              : "bg-[var(--cf-surface-2)] text-foreground font-medium border-s-2 border-[var(--cf-mint)] rounded-s-none ps-[10px]"
            : "text-muted-foreground hover:bg-[var(--cf-surface-2)]/70 hover:text-foreground",
        ].join(" ")
      }
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span
        className={`overflow-hidden whitespace-nowrap transition-[opacity,max-width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobile ? "" : collapsed ? "opacity-0 max-w-0 pointer-events-none" : "opacity-100 max-w-[160px]"
        }`}
      >
        {label}
      </span>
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

  return (
    <div className="relative min-h-screen bg-transparent text-foreground">
      <AnimatedBackground />
      {/* Desktop Sidebar — buttery smooth 224px <-> 64px */}
      <aside
        className={`fixed inset-y-0 start-0 z-30 hidden overflow-hidden border-e border-[var(--cf-border-subtle)] bg-[var(--cf-sidebar)] transition-[width] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] lg:flex lg:flex-col ${
          collapsed ? "w-[64px]" : "w-[224px]"
        }`}
        style={{
          paddingTop: "max(1rem, env(safe-area-inset-top))",
          paddingInline: "0.75rem",
          paddingBottom: "0.875rem",
        }}
      >
        {/* Brand — icon stays pinned at exact x-offset */}
        <div className="flex h-9 items-center gap-2.5 ps-[6px] mb-3 overflow-hidden whitespace-nowrap">
          <img
            src="/chronosflow-logo.png"
            alt="ChronosFlow"
            className="h-7 w-7 object-contain shrink-0"
          />
          <span
            className={`truncate text-[15px] font-heading font-semibold tracking-tight text-foreground transition-[opacity,max-width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              collapsed ? "opacity-0 max-w-0 pointer-events-none" : "opacity-100 max-w-[160px]"
            }`}
          >
            ChronosFlow
          </span>
        </div>

        {/* Collapse toggle — aligned in exact same icon column */}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="mb-3 flex h-9 w-full items-center gap-3 overflow-hidden whitespace-nowrap rounded-[10px] ps-[12px] pe-2.5 text-[12px] font-medium text-muted-foreground hover:bg-[var(--cf-surface-2)]/70 hover:text-foreground transition-colors duration-150 shrink-0"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4 shrink-0" /> : <PanelLeftClose className="w-4 h-4 shrink-0" />}
          <span
            className={`overflow-hidden whitespace-nowrap transition-[opacity,max-width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              collapsed ? "opacity-0 max-w-0 pointer-events-none" : "opacity-100 max-w-[140px]"
            }`}
          >
            Collapse
          </span>
        </button>

        <nav className="space-y-1">
          {primary.map((item) => (
            <NavItem key={item[1]} item={item} collapsed={collapsed} />
          ))}
          <div className="my-3 mx-2 h-px bg-[var(--cf-border-subtle)]" />
          {more.map((item) => (
            <NavItem key={item[1]} item={item} collapsed={collapsed} />
          ))}
        </nav>

        {/* Bottom Controls + Account Card */}
        <div className="mt-auto space-y-2 pt-3 border-t border-[var(--cf-border-subtle)]">
          <button
            type="button"
            onClick={toggleDarkLight}
            title={appliedTheme === "dark" ? "Switch to Light" : "Switch to Dark"}
            className="flex h-9 w-full items-center gap-3 overflow-hidden whitespace-nowrap rounded-[10px] ps-[12px] pe-2.5 text-[12px] text-muted-foreground hover:bg-[var(--cf-surface-2)] hover:text-foreground transition-colors duration-150"
          >
            {appliedTheme === "dark" ? <Moon className="w-4 h-4 shrink-0" /> : <Sun className="w-4 h-4 shrink-0" />}
            <span
              className={`flex flex-1 items-center justify-between gap-2 overflow-hidden transition-[opacity,max-width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed ? "opacity-0 max-w-0 pointer-events-none" : "opacity-100 max-w-[160px]"
              }`}
            >
              <span>{appliedTheme === "dark" ? "Dark" : "Light"}</span>
              {formatShortcut("D") && (
                <kbd dir="ltr" className="font-mono text-[10px] text-muted-foreground/70">
                  {formatShortcut("D")}
                </kbd>
              )}
            </span>
          </button>

          <div
            className={`flex items-center gap-1 overflow-hidden rounded-[12px] border p-1 transition-[border-color,background-color] duration-200 ${
              collapsed
                ? "border-transparent bg-transparent"
                : "border-[var(--cf-border-default)] bg-[var(--cf-surface-1)]"
            }`}
          >
            <button
              type="button"
              onClick={() => navigate("/account")}
              title={`${displayName} (${subLabel})`}
              className="flex flex-1 min-w-0 items-center gap-2.5 overflow-hidden rounded-[8px] p-0.5 text-start hover:bg-[var(--cf-surface-2)] transition-colors duration-150"
            >
              {userProfile?.profilePicture || user?.profilePicture ? (
                <img
                  src={userProfile?.profilePicture || user?.profilePicture}
                  alt={displayName}
                  className="h-8 w-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--cf-mint)] text-[11px] font-bold text-[var(--cf-mint-ink)]">
                  {initials}
                </span>
              )}
              <span
                className={`min-w-0 flex-1 overflow-hidden whitespace-nowrap transition-[opacity,max-width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  collapsed ? "opacity-0 max-w-0 pointer-events-none" : "opacity-100 max-w-[120px]"
                }`}
              >
                <span className="block truncate text-[12px] font-semibold text-foreground leading-tight">
                  {displayName}
                </span>
                <span dir="ltr" className="block truncate text-[11px] text-[var(--cf-amber)] leading-tight mt-0.5 tabular-nums text-start">
                  {subLabel}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={signOut}
              aria-label="Log out"
              tabIndex={collapsed ? -1 : 0}
              className={`rounded-[8px] p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-[opacity,width] duration-200 shrink-0 ${
                collapsed ? "opacity-0 w-0 p-0 overflow-hidden pointer-events-none" : "opacity-100"
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Top App Bar */}
      <header
        className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--cf-border-subtle)] bg-[var(--cf-sidebar)]/95 backdrop-blur px-4 pb-2.5 lg:hidden"
        style={{ paddingTop: "max(0.625rem, env(safe-area-inset-top))" }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/chronosflow-logo.png"
            alt="ChronosFlow"
            className="h-7 w-7 object-contain shrink-0"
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

      {/* Main Content — synced easing with sidebar */}
      <main
        className={`relative z-10 mx-auto w-full pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-4 transition-[margin,max-width] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:px-8 lg:py-6 ${
          collapsed ? "lg:ms-[64px] lg:max-w-[calc(100%-64px)]" : "lg:ms-[224px] lg:max-w-[calc(100%-224px)]"
        }`}
        style={{
          paddingInlineStart: "max(1rem, env(safe-area-inset-left))",
          paddingInlineEnd: "max(1rem, env(safe-area-inset-right))",
        }}
      >
        <div className="mx-auto max-w-[1200px]">
          <NotificationPermissionBanner />
          <Outlet />
        </div>
      </main>

      {/* Mobile 5-Tab Bottom Bar — auto-hides on scroll down, returns on scroll up */}
      <nav
        className={`fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--cf-border-default)] bg-[var(--cf-sidebar)] transition-transform duration-200 ease-out lg:hidden ${
          mobileNavHidden ? "translate-y-full" : "translate-y-0"
        }`}
        style={{
          paddingTop: "0.375rem",
          paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))",
          paddingInline: "0.25rem",
        }}
      >
        {mobilePrimary.map((item) => (
          <NavItem key={item[1]} item={item} mobile />
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className={`flex flex-col items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
            moreOpen ? "text-[var(--cf-mint)]" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Sheet */}
      {moreOpen && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/50 lg:hidden"
            onClick={closeSheet}
            aria-hidden="true"
          />
          <div className="fixed inset-x-3 bottom-[4.75rem] z-40 rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-2 lg:hidden">
            <div className="grid grid-cols-2 gap-1">
              {mobileMore.map((item) => (
                <NavItem key={item[1]} item={item} onNavigate={closeSheet} />
              ))}
            </div>
            <div className="mt-2 pt-2 border-t border-[var(--cf-border-subtle)] flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  closeSheet();
                  navigate("/account");
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2 py-2 text-[12px] font-medium text-[var(--cf-mint)] hover:bg-[var(--cf-mint-soft)]"
              >
                <span>Account</span>
              </button>
              <button
                type="button"
                onClick={toggleDarkLight}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2 py-2 text-[12px] text-muted-foreground hover:bg-[var(--cf-surface-2)]"
              >
                {appliedTheme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>Theme</span>
              </button>
              <button
                type="button"
                onClick={signOut}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2 py-2 text-[12px] text-destructive hover:bg-destructive/10"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log out</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
