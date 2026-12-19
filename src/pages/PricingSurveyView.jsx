import { useState } from "react";
import { CheckCircle2, Download } from "lucide-react";

const STORAGE_KEY = "cf_van_westendorp_responses";

function loadResponses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export default function PricingSurveyView() {
  const [form, setForm] = useState({
    tooCheap: "",
    bargain: "",
    gettingExpensive: "",
    tooExpensive: "",
    note: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [responses, setResponses] = useState(loadResponses);

  const handleSubmit = (e) => {
    e.preventDefault();
    const entry = {
      submittedAt: new Date().toISOString(),
      tooCheap: Number(form.tooCheap),
      bargain: Number(form.bargain),
      gettingExpensive: Number(form.gettingExpensive),
      tooExpensive: Number(form.tooExpensive),
      note: form.note.trim(),
    };
    const next = [...responses, entry];
    setResponses(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSubmitted(true);
    setForm({ tooCheap: "", bargain: "", gettingExpensive: "", tooExpensive: "", note: "" });
  };

  const exportCsv = () => {
    const header = "submittedAt,tooCheap,bargain,gettingExpensive,tooExpensive,note";
    const rows = responses.map(
      (r) => `${r.submittedAt},${r.tooCheap},${r.bargain},${r.gettingExpensive},${r.tooExpensive},"${(r.note || "").replace(/"/g, '""')}"`
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chronosflow-pricing-survey.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div dir="rtl" className="min-h-[100dvh] bg-background text-foreground px-4 py-10">
      <div className="mx-auto max-w-[560px] space-y-6">
        <header className="space-y-2">
          <div className="flex items-center gap-2.5">
            <img src="/chronosflow-logo.png" alt="ChronosFlow" className="h-8 w-8 object-contain" />
            <span className="font-heading text-[18px] font-semibold">ChronosFlow</span>
          </div>
          <h1 className="text-[24px] font-semibold leading-tight pt-2">
            نظرسنجی کوتاه قیمت‌گذاری
          </h1>
          <p className="text-[13px] text-muted-foreground leading-relaxed">
            لطفاً برای اشتراک <strong>ماهانه</strong> یک برنامه‌ریز روزانه (وب، ویندوز و اندروید با تقویم شمسی، لیست تسک‌های انعطاف‌پذیر، تایم‌لاین و هوش مصنوعی) این ۴ عدد را به <strong>تومان</strong> بنویسید.
          </p>
        </header>

        {submitted && (
          <div className="rounded-[12px] border border-[var(--cf-mint-border)] bg-[var(--cf-mint-soft)] p-4 flex items-center gap-2.5 text-[13px] text-[var(--cf-mint)]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>ممنون! نظر شما ثبت شد.</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 space-y-4"
        >
          {[
            { key: "tooCheap", label: "۱. در چه قیمتی آن‌قدر ارزان است که به کیفیتش شک می‌کنید؟ (تومان)" },
            { key: "bargain", label: "۲. در چه قیمتی حس می‌کنید ارزش خرید بسیار خوبی دارد (خوش‌قیمت)؟ (تومان)" },
            { key: "gettingExpensive", label: "۳. در چه قیمتی کم‌کم گران می‌شود ولی هنوز ممکن است بخرید؟ (تومان)" },
            { key: "tooExpensive", label: "۴. در چه قیمتی آن‌قدر گران است که اصلاً نمی‌خرید؟ (تومان)" },
          ].map(({ key, label }) => (
            <div key={key}>
              <label htmlFor={`vw-${key}`} className="block text-[13px] font-medium text-foreground mb-1.5">
                {label}
              </label>
              <input
                id={`vw-${key}`}
                type="number"
                min="0"
                step="1000"
                required
                dir="ltr"
                placeholder="e.g. 150000"
                value={form[key]}
                onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                className="w-full rounded-[8px] border border-[var(--cf-border-default)] bg-background px-3 py-2.5 font-mono text-[14px] text-foreground outline-none focus:border-[var(--cf-mint-border)] text-start"
              />
            </div>
          ))}

          <div>
            <label htmlFor="vw-note" className="block text-[13px] font-medium text-foreground mb-1.5">
              نظر یا پیشنهاد اختیاری
            </label>
            <textarea
              id="vw-note"
              rows={2}
              value={form.note}
              onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
              placeholder="کدام قابلیت برایتان مهم‌تر است؟"
              className="w-full rounded-[8px] border border-[var(--cf-border-default)] bg-background px-3 py-2 text-[13px] text-foreground outline-none focus:border-[var(--cf-mint-border)]"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-[8px] bg-[var(--cf-mint)] py-2.5 text-[14px] font-semibold text-[var(--cf-mint-ink)] hover:opacity-90 transition-opacity"
          >
            ثبت پاسخ
          </button>
        </form>

        {responses.length > 0 && (
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span className="tabular-nums">{responses.length.toLocaleString("fa-IR")} پاسخ ثبت‌شده روی این مرورگر</span>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] px-3 py-1.5 text-foreground hover:bg-[var(--cf-surface-2)]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>دانلود CSV</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
