import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  Hourglass,
  Laptop,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useAppStore } from "@/store/useAppStore";
import { SubscriptionService } from "@/services/SubscriptionService";
import { PLANS, PRICING_FAQ, PRICING_META, formatToman } from "@/config/plans.config";
import toast from "react-hot-toast";

function resizeAvatarToDataUrl(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function getInitials(name, email) {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export default function AccountBillingView() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { userProfile, subscriptionStatus, refreshSubscription, updateUserProfile } = useAppStore();

  const [cycle, setCycle] = useState(PRICING_META.defaultBillingCycle); // "monthly" | "annual"
  const [selectedId, setSelectedId] = useState("flow");
  const [loading, setLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ displayName: "", username: "", profilePicture: "" });
  const fileInputRef = useRef(null);

  const displayName = userProfile?.displayName || user?.displayName || user?.email?.split("@")[0] || "User";
  const username = userProfile?.settings?.username || "";
  const profilePicture = userProfile?.profilePicture || user?.profilePicture || "";
  const email = user?.email || "";
  const initials = getInitials(displayName, email);
  const isWeb = SubscriptionService.isWebPlatform();

  const daysLeft = subscriptionStatus?.days_remaining ?? PRICING_META.trialDays;
  const isSubActive = subscriptionStatus?.status === "active";
  const activePlanId = isSubActive
    ? subscriptionStatus?.plan === "monthly"
      ? "spark"
      : subscriptionStatus?.plan === "yearly"
      ? "flow"
      : subscriptionStatus?.plan
    : null;
  const activePlanObj = PLANS.find((p) => p.id === activePlanId) || null;
  const activePlanLabel = isSubActive
    ? activePlanObj?.nameEn || subscriptionStatus?.plan || "Active"
    : `${PRICING_META.trialDays}-day demo`;
  const statusLabel = isSubActive ? `Active plan · ${activePlanLabel}` : "Demo access";
  const pct = Math.min(100, Math.max(8, Math.round(((PRICING_META.trialDays - daysLeft) / PRICING_META.trialDays) * 100)));

  const selectedPlan = PLANS.find((p) => p.id === selectedId) || PLANS[1];

  // Offer JSON-LD structured data built directly from plans.config.js
  const jsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "ChronosFlow",
      applicationCategory: "ProductivityApplication",
      operatingSystem: "Web, Windows, Android",
      offers: PLANS.map((plan) => ({
        "@type": "Offer",
        name: `${plan.nameEn} (${plan.nameFa})`,
        priceCurrency: PRICING_META.currency,
        price:
          plan.billingType === "lifetime"
            ? plan.oneTimePrice
            : cycle === "annual"
            ? plan.annualPrice
            : plan.monthlyPrice,
        availability: "https://schema.org/InStock",
      })),
    }),
    [cycle]
  );

  const openEditProfile = () => {
    setProfileForm({ displayName, username, profilePicture });
    setEditOpen(true);
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    try {
      const dataUrl = await resizeAvatarToDataUrl(file, 256);
      setProfileForm((prev) => ({ ...prev, profilePicture: dataUrl }));
    } catch {
      toast.error("Could not process image");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const cleanName = profileForm.displayName.trim();
    const cleanUsername = profileForm.username
      .trim()
      .replace(/^@+/, "")
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "");
    if (!cleanName) {
      toast.error("Display name is required");
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfile({
        displayName: cleanName,
        profilePicture: profileForm.profilePicture,
        settings: { ...(userProfile?.settings || {}), username: cleanUsername },
      });
      toast.success("Profile updated");
      setEditOpen(false);
    } catch (err) {
      toast.error(err.message || "Could not update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCheckout = async (plan) => {
    setSelectedId(plan.id);
    if (!isWeb) {
      toast("Subscription billing is managed on the web app.");
      return;
    }
    setLoading(true);
    try {
      const res = await SubscriptionService.createCheckout(plan.apiPlan, "mock");
      if (res.provider === "mock") {
        await SubscriptionService.verifyCheckout(res.transaction_id);
        await refreshSubscription();
        toast.success(`پلن ${plan.nameFa} فعال شد`);
      } else if (res.checkout_url) {
        window.location.href = res.checkout_url;
      }
    } catch (err) {
      toast.error(err.message || "Checkout failed");
    } finally {
      setLoading(false);
    }
  };

  const getDisplayPrice = (plan) => {
    if (plan.billingType === "lifetime") {
      return { main: formatToman(plan.oneTimePrice), unit: `${PRICING_META.currencyLabel} · یک‌بار`, sub: null };
    }
    if (cycle === "annual") {
      const monthlyEq = plan.annualMonthlyEquivalent ?? Math.round(plan.annualPrice / 12);
      return {
        main: formatToman(monthlyEq),
        unit: `${PRICING_META.currencyLabel} در ماه`,
        sub: `${formatToman(plan.annualPrice)} تومان سالانه${plan.annualSavingsPercent ? ` · ${plan.annualSavingsPercent.toLocaleString("fa-IR")}٪ صرفه‌جویی` : ""}`,
      };
    }
    return {
      main: formatToman(plan.monthlyPrice),
      unit: `${PRICING_META.currencyLabel} در ماه`,
      sub: "پرداخت ماهانه",
    };
  };

  return (
    <div className="space-y-8 pb-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Top Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Account &amp; billing</p>
          <h1 className="text-[28px] font-heading font-semibold tracking-tight text-foreground mt-0.5">
            {displayName}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/pricing-survey")}
            className="rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-3 py-2 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Pricing survey
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-3.5 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </button>
        </div>
      </header>

      {/* Profile + Trial Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 flex flex-col justify-between gap-5">
          <div className="flex items-center gap-3.5">
            {profilePicture ? (
              <img
                src={profilePicture}
                alt={displayName}
                className="h-12 w-12 shrink-0 rounded-full object-cover border border-[var(--cf-border-default)]"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--cf-mint)] text-[15px] font-bold text-[var(--cf-mint-ink)]">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold text-foreground truncate">{displayName}</p>
              <p className="text-[13px] text-muted-foreground truncate">
                {username ? `@${username} · ` : ""}{email}
              </p>
            </div>
            <button
              type="button"
              onClick={openEditProfile}
              className="rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-[var(--cf-surface-3)] transition-colors"
            >
              Edit
            </button>
          </div>
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[var(--cf-border-subtle)] text-[13px]">
            <div>
              <p className="text-[12px] text-muted-foreground">Calendar</p>
              <p className="font-medium text-foreground mt-0.5">Solar Hijri (1405)</p>
            </div>
            <div>
              <p className="text-[12px] text-muted-foreground">Languages</p>
              <p className="font-medium text-foreground mt-0.5">Persian &amp; English</p>
            </div>
          </div>
        </section>

        <section className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                <Hourglass className="w-3.5 h-3.5 text-[var(--cf-mint)]" />
                {statusLabel}
              </p>
              <p dir="ltr" className="text-[24px] font-semibold text-foreground mt-2 tabular-nums">
                {daysLeft} days left
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--cf-mint-border)] bg-[var(--cf-mint-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--cf-mint)]">
              <Calendar className="w-3 h-3" />
              {activePlanLabel}
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px] text-muted-foreground tabular-nums">
              <span>{pct}% elapsed</span>
              <span>No upfront card</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--cf-surface-3)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--cf-mint)] transition-[width] duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Pricing Section (RTL Persian) */}
      <section dir="rtl" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[22px] font-semibold text-foreground">انتخاب پلن</h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              خرید مستقیم با امکان لغو تمدید در هر زمان
            </p>
          </div>

          {/* Monthly / Annual Toggle */}
          <div className="inline-flex items-center rounded-[10px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-1">
            <button
              type="button"
              onClick={() => setCycle("monthly")}
              className={`rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                cycle === "monthly"
                  ? "bg-[var(--cf-surface-3)] text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              ماهانه
            </button>
            <button
              type="button"
              onClick={() => setCycle("annual")}
              className={`rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                cycle === "annual"
                  ? "bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              سالانه · ۲۲٪ صرفه‌جویی
            </button>
          </div>
        </div>

        {/* Good / Better / Best Plan Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLANS.map((plan) => {
            const isSelected = selectedId === plan.id;
            const isCurrentActive = activePlanId === plan.id;
            const isRec = plan.recommended;
            const price = getDisplayPrice(plan);
            return (
              <article
                key={plan.id}
                onClick={() => setSelectedId(plan.id)}
                className={`relative rounded-[12px] border p-5 flex flex-col gap-4 cursor-pointer transition-all duration-150 ${
                  isRec
                    ? "border-[var(--cf-mint)] ring-1 ring-[var(--cf-mint-border)] bg-[var(--cf-surface-1)] hover:-translate-y-0.5"
                    : isSelected
                    ? "border-[var(--cf-border-strong)] bg-[var(--cf-surface-2)] -translate-y-0.5"
                    : "border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] hover:border-[var(--cf-border-strong)] hover:bg-[var(--cf-surface-2)]/60 hover:-translate-y-0.5"
                }`}
                style={
                  isRec
                    ? {
                        backgroundImage:
                          "radial-gradient(360px 180px at 50% 0%, var(--cf-mint-soft), transparent 72%)",
                      }
                    : undefined
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div dir="ltr" className="text-start">
                    <h3 className="font-heading text-[18px] font-semibold text-foreground">{plan.nameEn}</h3>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isCurrentActive && (
                      <span className="rounded-[6px] bg-[var(--cf-mint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--cf-mint-ink)]">
                        فعال
                      </span>
                    )}
                    {plan.badgeFa && !isCurrentActive && (
                      <span
                        className={`rounded-[6px] px-2 py-0.5 text-[11px] font-medium ${
                          isRec
                            ? "bg-[var(--cf-mint-soft)] text-[var(--cf-mint)] border border-[var(--cf-mint-border)]"
                            : "bg-[var(--cf-surface-2)] text-muted-foreground border border-[var(--cf-border-subtle)]"
                        }`}
                      >
                        {plan.badgeFa}
                      </span>
                    )}
                  </div>
                </div>

                {/* Real text price */}
                <div className="pb-4 border-b border-[var(--cf-border-subtle)]">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[30px] font-semibold text-foreground tabular-nums">
                      {price.main}
                    </span>
                    <span className="text-[12px] text-muted-foreground">{price.unit}</span>
                  </div>
                  {price.sub && (
                    <p className="text-[12px] text-muted-foreground mt-1">{price.sub}</p>
                  )}
                  {plan.billingType === "lifetime" && (
                    <p className="text-[12px] font-medium text-[var(--cf-amber)] mt-2 tabular-nums">
                      {PRICING_META.founderBatch.remaining.toLocaleString("fa-IR")} از{" "}
                      {PRICING_META.founderBatch.total.toLocaleString("fa-IR")} باقی‌مانده
                    </p>
                  )}
                </div>

                <div className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  <Laptop className="w-3.5 h-3.5 shrink-0" />
                  <span>تا {plan.deviceLimit.toLocaleString("fa-IR")} دستگاه فعال</span>
                </div>

                <ul className="space-y-2.5 flex-1">
                  {plan.featuresFa.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-[13px] text-foreground/90 leading-snug">
                      <CheckCircle2 className="w-4 h-4 text-[var(--cf-mint)] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={loading || isCurrentActive}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCheckout(plan);
                  }}
                  className={`w-full rounded-[8px] py-2.5 text-[13px] font-semibold transition-colors disabled:opacity-70 ${
                    isCurrentActive
                      ? "bg-[var(--cf-mint-soft)] text-[var(--cf-mint)] border border-[var(--cf-mint-border)] cursor-default"
                      : isRec
                      ? "bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] hover:opacity-90"
                      : "bg-[var(--cf-surface-2)] text-foreground border border-[var(--cf-border-default)] hover:bg-[var(--cf-surface-3)]"
                  }`}
                >
                  {isCurrentActive
                    ? `پلن فعال: ${plan.nameEn}`
                    : loading && selectedId === plan.id
                    ? "در حال اتصال..."
                    : plan.ctaFa}
                </button>
              </article>
            );
          })}
        </div>

        {/* Trial End & Free Partner Policies */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-[var(--cf-mint)] shrink-0 mt-0.5" />
            <div className="text-[13px] leading-relaxed">
              <p className="font-medium text-foreground mb-0.5">بعد از پایان دوره‌ی تست چه می‌شود؟</p>
              <p className="text-muted-foreground">{PRICING_META.trialEndPolicy}</p>
            </div>
          </div>
          <div className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4 flex items-start gap-3">
            <Users className="w-4 h-4 text-[var(--cf-mint)] shrink-0 mt-0.5" />
            <div className="text-[13px] leading-relaxed">
              <p className="font-medium text-foreground mb-0.5">دعوت رایگان پارتنر</p>
              <p className="text-muted-foreground">{PRICING_META.freePartnerPolicy}</p>
            </div>
          </div>
        </div>

        {/* Short FAQ */}
        <div className="space-y-3 pt-2">
          <h3 className="text-[16px] font-semibold text-foreground">سوالات متداول</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {PRICING_FAQ.map((item) => (
              <div
                key={item.q}
                className="rounded-[12px] border border-[var(--cf-border-subtle)] bg-[var(--cf-surface-1)] p-4 space-y-1.5"
              >
                <p className="text-[13px] font-semibold text-foreground">{item.q}</p>
                <p className="text-[12px] text-muted-foreground leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Selected Plan note for non-web */}
        {!isWeb && (
          <p className="text-[12px] text-muted-foreground">
            مدیریت و پرداخت اشتراک ({selectedPlan.nameFa}) فقط در نسخه‌ی وب فعال است.
          </p>
        )}
      </section>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit profile"
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-[400px] rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-[17px] font-semibold text-foreground">Edit profile</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Close"
                className="rounded-[8px] p-1 text-muted-foreground hover:text-foreground hover:bg-[var(--cf-surface-2)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              {profileForm.profilePicture ? (
                <img
                  src={profileForm.profilePicture}
                  alt="Avatar preview"
                  className="h-14 w-14 rounded-full object-cover border border-[var(--cf-border-default)]"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--cf-mint)] text-[16px] font-bold text-[var(--cf-mint-ink)]">
                  {getInitials(profileForm.displayName, email)}
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-[var(--cf-surface-3)]"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Upload photo</span>
                </button>
                {profileForm.profilePicture && (
                  <button
                    type="button"
                    onClick={() => setProfileForm((prev) => ({ ...prev, profilePicture: "" }))}
                    className="rounded-[8px] px-2.5 py-1.5 text-[12px] text-muted-foreground hover:text-destructive"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="prof-name" className="block text-[12px] text-muted-foreground mb-1.5">
                Display name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={profileForm.displayName}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, displayName: e.target.value }))}
                className="w-full rounded-[8px] border border-[var(--cf-border-default)] bg-background px-3 py-2 text-[14px] text-foreground outline-none focus:border-[var(--cf-mint-border)]"
              />
            </div>

            <div>
              <label htmlFor="prof-username" className="block text-[12px] text-muted-foreground mb-1.5">
                Username
              </label>
              <div className="flex items-center rounded-[8px] border border-[var(--cf-border-default)] bg-background px-3 py-2 focus-within:border-[var(--cf-mint-border)]">
                <span className="text-[14px] text-muted-foreground me-1">@</span>
                <input
                  id="prof-username"
                  type="text"
                  placeholder="your_username"
                  value={profileForm.username}
                  onChange={(e) => setProfileForm((prev) => ({ ...prev, username: e.target.value }))}
                  className="flex-1 bg-transparent text-[14px] text-foreground outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-[8px] border border-[var(--cf-border-default)] px-3.5 py-2 text-[13px] font-medium text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-[8px] bg-[var(--cf-mint)] px-4 py-2 text-[13px] font-semibold text-[var(--cf-mint-ink)] hover:opacity-90 disabled:opacity-50"
              >
                {savingProfile ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
