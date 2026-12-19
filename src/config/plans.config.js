/**
 * Single source of truth for ChronosFlow plans, pricing, limits, and FAQ.
 * Edit prices/limits here without touching UI components.
 * Prices are draft hypotheses in Iranian Toman (IRT) pending Van Westendorp validation.
 */

export const PRICING_META = {
  currency: "IRT",
  currencyLabel: "تومان",
  trialDays: 14,
  defaultBillingCycle: "annual", // "monthly" | "annual"
  freePartnerPolicy:
    "هر کاربر پولی می‌تواند یک پارتنر را رایگان دعوت کند (فقط نمایش مشترک و چک‌لیست؛ بدون هوش مصنوعی و آمار).",
  trialEndPolicy:
    "پس از پایان دوره‌ی تست ۱۴ روزه، هیچ مبلغی به‌صورت خودکار کسر نمی‌شود. حساب شما فقط‌خواندنی (Read-only) می‌شود و خروجی گرفتن از داده‌ها همیشه آزاد خواهد بود.",
  founderBatch: {
    total: 100,
    remaining: 100, // [confirm] update dynamically or manually as Founder seats sell
    fairUseAiCap: "تا ۲۰۰ درخواست هوش مصنوعی در روز",
  },
};

export const PLANS = [
  {
    id: "spark",
    apiPlan: "monthly",
    nameFa: "جرقه",
    nameEn: "Spark",
    recommended: false,
    badgeFa: null,
    billingType: "recurring",
    monthlyPrice: 89000,
    annualPrice: 890000,
    deviceLimit: 1,
    aiLimitLabel: "۳ ثبت تسک هوشمند در روز",
    ctaFa: "شروع تست ۱۴ روزه",
    featuresFa: [
      "تسک و تایم‌لاین نامحدود",
      "تقویم شمسی و میلادی",
      "۳ ثبت تسک با هوش مصنوعی در روز",
      "۱ دستگاه فعال",
      "دعوت رایگان ۱ پارتنر (چک‌لیست مشترک)",
    ],
  },
  {
    id: "flow",
    apiPlan: "yearly",
    nameFa: "جریان",
    nameEn: "Flow",
    recommended: true,
    badgeFa: "محبوب‌ترین",
    billingType: "recurring",
    monthlyPrice: 190000,
    annualPrice: 1788000,
    annualMonthlyEquivalent: 149000,
    annualSavingsPercent: 22,
    deviceLimit: 3,
    aiLimitLabel: "ثبت هوشمند نامحدود (مصرف منصفانه)",
    ctaFa: "شروع تست ۱۴ روزه جریان",
    featuresFa: [
      "همه‌ی امکانات جرقه",
      "ثبت هوشمند نامحدود (مصرف منصفانه)",
      "پیشنهاد هوشمند زمان آزاد",
      "آمار و تحلیل پیشرفت",
      "حالت پارتنر و تیم",
      "۳ دستگاه همزمان",
    ],
  },
  {
    id: "founder",
    apiPlan: "yearly",
    nameFa: "بنیان‌گذار",
    nameEn: "Founder",
    recommended: false,
    badgeFa: "مادام‌العمر",
    billingType: "lifetime",
    oneTimePrice: 5400000,
    deviceLimit: 3,
    aiLimitLabel: "دسترسی زودهنگام + سقف منصفانه ۲۰۰ درخواست/روز",
    ctaFa: "رزرو نسخه‌ی بنیان‌گذار",
    featuresFa: [
      "همه‌ی امکانات جریان برای همیشه",
      "۳ دستگاه همزمان",
      "دسترسی زودهنگام به قابلیت‌های AI",
      "سقف مصرف منصفانه (۲۰۰ درخواست AI/روز)",
      "قیمت بالاتر در سری‌های بعدی",
    ],
  },
];

export const PRICING_FAQ = [
  {
    q: "تعداد دستگاه‌های مجاز در هر پلن چقدر است؟",
    a: "جرقه از ۱ دستگاه فعال و پلن‌های جریان و بنیان‌گذار هرکدام از ۳ دستگاه همزمان (وب، ویندوز و اندروید) پشتیبانی می‌کنند.",
  },
  {
    q: "اگر اشتراک را لغو کنم چه می‌شود؟",
    a: "هر زمان می‌توانید تمدید را متوقف کنید. پس از پایان دوره‌ی پرداخت‌شده (یا تست ۱۴ روزه)، حساب شما فقط‌خواندنی می‌شود و همیشه می‌توانید از داده‌هایتان خروجی بگیرید.",
  },
  {
    q: "مصرف منصفانه (Fair Use) در پلن بنیان‌گذار یعنی چه؟",
    a: "برای حفظ کیفیت و سرعت سرور برای همه، سقف روزانه‌ی درخواست‌های هوش مصنوعی تا ۲۰۰ درخواست در روز است که برای استفاده‌ی روزمره بیش از نیاز است.",
  },
  {
    q: "دعوت پارتنر چطور کار می‌کند؟",
    a: "هر کاربر دارای اشتراک پولی می‌تواند یک پارتنر را به‌صورت رایگان دعوت کند. پارتنر فقط تسک‌های اشتراکی و چک‌لیست مشترک را می‌بیند (بدون دسترسی به هوش مصنوعی و آمار).",
  },
];

export function formatToman(amount) {
  return Number(amount || 0).toLocaleString("fa-IR");
}
