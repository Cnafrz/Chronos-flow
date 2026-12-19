import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Calendar, CheckCircle2, Hourglass, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useAppStore } from "@/store/useAppStore";
import { SubscriptionService } from "@/services/SubscriptionService";
import toast from "react-hot-toast";

const PERSIAN_PLANS = [
  {
    id: "starter",
    apiPlan: "monthly",
    name: "استارتر",
    badge: "ماهانه",
    price: "۱۹۰٬۰۰۰",
    unit: "تومان / ماه",
    features: [
      "تسک و تایم‌لاین نامحدود",
      "تقویم شمسی و میلادی",
      "۱۰ تسک هوش مصنوعی در روز",
    ],
    cta: "انتخاب استارتر",
  },
  {
    id: "pro",
    apiPlan: "yearly",
    name: "فلو پرو",
    badge: "محبوب‌ترین",
    featured: true,
    price: "۱۴۹٬۰۰۰",
    unit: "تومان / ماه · سالانه",
    features: [
      "ثبت نامحدود با هوش مصنوعی",
      "پیشنهاد هوشمند زمان آزاد",
      "آمار، پارتنر و تم‌ها",
    ],
    cta: "انتخاب فلو پرو",
  },
  {
    id: "lifetime",
    apiPlan: "yearly",
    name: "مادام‌العمر",
    badge: "یک‌بار پرداخت",
    amberBadge: true,
    price: "۳٬۹۰۰٬۰۰۰",
    unit: "تومان یک‌بار",
    features: [
      "تمام امکانات فلو پرو",
      "تا ۳ دستگاه همزمان",
      "دسترسی زودهنگام به هوش مصنوعی",
    ],
    cta: "انتخاب مادام‌العمر",
  },
];

function getInitials(name, email) {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export default function AccountBillingView() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { userProfile, subscriptionStatus, refreshSubscription } = useAppStore();
  const [selectedId, setSelectedId] = useState("pro");
  const [loading, setLoading] = useState(false);

  const displayName = userProfile?.displayName || user?.displayName || user?.email?.split("@")[0] || "User";
  const email = user?.email || "";
  const initials = getInitials(displayName, email);
  const selectedPlan = PERSIAN_PLANS.find((p) => p.id === selectedId) || PERSIAN_PLANS[1];
  const isWeb = SubscriptionService.isWebPlatform();

  const daysLeft = subscriptionStatus?.days_remaining ?? 14;
  const statusLabel = subscriptionStatus?.status === "active" ? "ACTIVE PLAN" : "TRIAL ACCESS";
  const pct = Math.min(100, Math.max(8, Math.round(((14 - daysLeft) / 14) * 100)));

  const handleUpgrade = async () => {
    if (!isWeb) {
      toast("Subscription billing is managed on the web app.");
      return;
    }
    setLoading(true);
    try {
      const res = await SubscriptionService.createCheckout(selectedPlan.apiPlan, "mock");
      if (res.provider === "mock") {
        await SubscriptionService.verifyCheckout(res.transaction_id);
        await refreshSubscription();
        toast.success(`پلن ${selectedPlan.name} فعال شد`);
      } else if (res.checkout_url) {
        window.location.href = res.checkout_url;
      }
    } catch (err) {
      toast.error(err.message || "Checkout failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--cf-mint)]">
            ACCOUNT &amp; BILLING
          </p>
          <h1 className="text-[28px] font-semibold tracking-tight text-foreground mt-1">
            {displayName}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-3.5 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground hover:bg-[var(--cf-surface-2)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
      </header>

      {/* Top Row: Profile Card + Trial Countdown Card */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4">
        {/* Profile */}
        <section className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 flex flex-col justify-between gap-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--cf-mint)] text-[15px] font-bold text-[var(--cf-mint-ink)]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold text-foreground truncate">{displayName}</p>
              <p className="text-[13px] text-muted-foreground truncate">{email}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/settings")}
              className="rounded-[10px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-[var(--cf-surface-3)] transition-colors"
            >
              Edit
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[var(--cf-border-subtle)] text-[13px]">
            <div>
              <p className="text-[12px] text-muted-foreground">Calendar</p>
              <p className="font-medium text-foreground mt-0.5">Solar Hijri (۱۴۰۵)</p>
            </div>
            <div>
              <p className="text-[12px] text-muted-foreground">Languages</p>
              <p className="font-medium text-foreground mt-0.5">Persian &amp; English</p>
            </div>
          </div>
        </section>

        {/* Trial Countdown */}
        <section className="rounded-[16px] border border-[var(--cf-amber-border)] bg-[var(--cf-surface-1)] p-5 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--cf-amber)]">
                <Hourglass className="w-3.5 h-3.5" />
                {statusLabel}
              </p>
              <p dir="ltr" className="text-[24px] font-semibold text-foreground mt-2 tabular-nums">
                {daysLeft} days left
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--cf-amber)] px-2.5 py-1 text-[11px] font-semibold text-[#181207]">
              <Calendar className="w-3 h-3" />
              {subscriptionStatus?.plan === "trial" ? "Free Trial" : subscriptionStatus?.plan || "Trial"}
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px] text-muted-foreground tabular-nums">
              <span>{pct}% elapsed</span>
              <span>{daysLeft}d remaining</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--cf-surface-3)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--cf-amber)] transition-[width] duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* 3 Persian Plans */}
      <section dir="rtl" className="space-y-4">
        <h2 className="text-[20px] font-semibold text-foreground">انتخاب اشتراک</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PERSIAN_PLANS.map((plan) => {
            const isSelected = selectedId === plan.id;
            return (
              <div
                key={plan.id}
                onClick={() => setSelectedId(plan.id)}
                className={`rounded-[16px] border p-5 flex flex-col gap-5 cursor-pointer transition-colors duration-150 ${
                  isSelected
                    ? "border-[var(--cf-mint)] bg-[var(--cf-surface-1)]"
                    : "border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] hover:border-[var(--cf-border-strong)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[16px] font-semibold text-foreground">{plan.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      plan.featured
                        ? "border border-[var(--cf-mint-border)] bg-[var(--cf-mint-soft)] text-[var(--cf-mint)]"
                        : plan.amberBadge
                        ? "text-[var(--cf-amber)]"
                        : "text-muted-foreground"
                    }`}
                  >
                    {plan.badge}
                  </span>
                </div>

                <div className="pb-4 border-b border-[var(--cf-border-subtle)]">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[28px] font-semibold text-foreground tabular-nums">
                      {plan.price}
                    </span>
                    <span className="text-[12px] text-muted-foreground">{plan.unit}</span>
                  </div>
                </div>

                <ul className="space-y-2.5 flex-1">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2 text-[13px] text-foreground/90">
                      <CheckCircle2 className="w-4 h-4 text-[var(--cf-mint)] shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className={`w-full rounded-[10px] py-2.5 text-[13px] font-semibold transition-colors ${
                    isSelected
                      ? "bg-[var(--cf-mint)] text-[var(--cf-mint-ink)]"
                      : "bg-[var(--cf-surface-2)] text-foreground hover:bg-[var(--cf-surface-3)]"
                  }`}
                >
                  {isSelected ? `انتخاب‌شده · ${plan.name}` : plan.cta}
                </button>
              </div>
            );
          })}
        </div>

        {/* Bottom CTA bar */}
        <div className="rounded-[14px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 text-[13px] text-muted-foreground">
            <ShieldCheck className="w-4 h-4 text-[var(--cf-mint)]" />
            <span>ضمانت بازگشت وجه ۱۴ روزه</span>
          </div>
          <button
            type="button"
            disabled={loading || !isWeb}
            onClick={handleUpgrade}
            className="rounded-[10px] bg-[var(--cf-mint)] px-5 py-2.5 text-[13px] font-semibold text-[var(--cf-mint-ink)] hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {loading ? "در حال اتصال..." : `ارتقا به ${selectedPlan.name} — ${selectedPlan.price} تومان`}
          </button>
        </div>
      </section>
    </div>
  );
}
