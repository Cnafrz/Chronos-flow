import { useState, useRef } from "react";
import { useAnalyticsData } from "@/hooks/useAnalyticsData";
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer } from "recharts";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const COLORS = {
  target: "#10b981", // Green
  progress: "#ffffff", // White
  partner: "#3b82f6", // Blue
  warning: "#eab308", // Yellow
  missed: "#ef4444", // Red
  base: "#1f2937"
};

export default function AnalyticsView() {
  const [dateRange, setDateRange] = useState("this-month");
  const [filterCategory, setFilterCategory] = useState(null);
  const dashboardRef = useRef(null);

  const data = useAnalyticsData(dateRange);

  const exportCSV = () => {
    const escapeCsv = (val) => {
      const s = String(val ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = [
      ["Category", "Completed", "Total", "Hours"],
      ...data.categoryStats.map((c) => [c.name, c.completed, c.total, c.hours.toFixed(1)]),
    ];
    const csvContent = rows.map((r) => r.map(escapeCsv).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "analytics_report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportPDF = async () => {
    if (!dashboardRef.current) return;
    const isDark = document.documentElement.classList.contains("dark");
    const canvas = await html2canvas(dashboardRef.current, {
      backgroundColor: isDark ? "#0E1013" : "#FFFFFF",
    });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
    pdf.save("analytics_report.pdf");
  };

  return (
    <div className="pb-20">
      <div className="flex flex-wrap items-end justify-between mb-6 gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-foreground">Analytics</h1>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="text-[13px] bg-[var(--cf-surface-1)] border border-[var(--cf-border-default)] rounded-[8px] px-3.5 py-1.5 outline-none focus:border-[var(--cf-mint-border)]"
          >
            <option value="today">Today</option>
            <option value="this-week">This Week</option>
            <option value="this-month">This Month</option>
            <option value="last-month">Last Month</option>
            <option value="this-year">This Year</option>
          </select>
          <button onClick={exportCSV} className="text-[13px] px-3.5 py-1.5 rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] hover:bg-[var(--cf-surface-2)] transition-colors">CSV</button>
          <button onClick={exportPDF} className="text-[13px] px-3.5 py-1.5 rounded-[8px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] hover:bg-[var(--cf-surface-2)] transition-colors">PDF</button>
        </div>
      </div>

      <div ref={dashboardRef} className="space-y-6">
        
        {/* INSIGHTS */}
        {data.insights.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {data.insights.map((insight, idx) => (
              <div key={idx} className="rounded-[14px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4 flex items-start gap-3">
                <div className="w-2 h-2 rounded-full mt-1.5 bg-[var(--cf-mint)] shrink-0" />
                <p className="text-[13px] text-muted-foreground leading-relaxed">{insight}</p>
              </div>
            ))}
          </div>
        )}

        {/* WEEKLY REVIEW */}
        {dateRange === "this-week" && (
          <div className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5">
            <h2 className="text-[13px] font-medium text-[var(--cf-mint)] mb-4">Weekly review</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Best Category</p>
                <p className="font-semibold text-lg">
                  {data.categoryStats.length > 0 
                    ? [...data.categoryStats].sort((a,b)=>b.completed - a.completed)[0].name 
                    : "N/A"}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Completion Rate</p>
                <p className="font-semibold text-lg">
                  {data.categoryStats.reduce((acc, c) => acc + c.total, 0) > 0 
                    ? Math.round((data.categoryStats.reduce((acc, c) => acc + c.completed, 0) / data.categoryStats.reduce((acc, c) => acc + c.total, 0)) * 100)
                    : 0}%
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Actionable Suggestion</p>
                <p className="font-medium text-sm mt-1">
                  {data.missedRanked.length > 0
                    ? `Consider allocating more time for: ${data.missedRanked[0].title}`
                    : "Great job this week! Keep up the momentum."}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* CATEGORY PERFORMANCE */}
          <div className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5">
            <h2 className="text-[13px] font-medium text-muted-foreground mb-4">Category performance</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.categoryStats} onClick={(e) => { if(e && e.activePayload) setFilterCategory(e.activePayload[0].payload.name) }}>
                  <XAxis dataKey="name" stroke="currentColor" className="text-muted-foreground" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{fill: 'rgba(255,255,255,0.04)'}} contentStyle={{ backgroundColor: 'var(--cf-surface-1)', borderColor: 'var(--cf-border-default)', borderRadius: '8px' }} />
                  <Bar dataKey="completed" fill="var(--cf-mint)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* GOAL PROGRESS */}
          <div className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5">
            <h2 className="text-[13px] font-medium text-muted-foreground mb-4">Goal progress</h2>
            <div className="space-y-4">
              {data.goalProgress.length === 0 ? (
                <p className="text-[13px] text-muted-foreground py-10 text-center">No active goals found in this period.</p>
              ) : (
                data.goalProgress.map(goal => {
                  const unit = goal.metric === "hours" ? "hrs" : "sessions";
                  return (
                    <div key={goal.id} className="space-y-1.5">
                      <div className="flex justify-between text-[13px] gap-2">
                        <span className="font-medium text-foreground truncate">{goal.title}</span>
                        <span dir="ltr" className="font-mono text-[12px] text-muted-foreground tabular-nums shrink-0">
                          {Math.round(goal.current)} / {goal.target}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[var(--cf-surface-3)] rounded-full overflow-hidden">
                        <div className="h-full bg-[var(--cf-mint)] transition-all" style={{ width: `${Math.min(100, goal.progress)}%` }} />
                      </div>
                      <div className="flex justify-between text-[12px] text-muted-foreground tabular-nums">
                        <span>Remaining: {goal.paceNeeded.toFixed(0)} {unit}</span>
                        <span>Partner: {Math.round(goal.partnerCurrent)}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* HEATMAP & MISSED TASKS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 overflow-hidden">
            <h2 className="text-[13px] font-medium text-muted-foreground mb-4">Activity heatmap</h2>
            <div className="flex flex-wrap gap-1">
               {data.heatmapData.slice(0, 120).map((day, i) => (
                 <div 
                   key={i} 
                   className={`group relative w-3 h-3 rounded-[3px] ${day.count > 0 ? (day.count > 3 ? 'bg-[var(--cf-mint)]' : 'bg-[var(--cf-mint)]/45') : 'bg-[var(--cf-surface-3)]'}`}
                 >
                   <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 z-10 hidden group-hover:block w-max bg-[var(--cf-surface-2)] text-foreground border border-[var(--cf-border-default)] text-xs py-1 px-2 rounded-[6px] pointer-events-none">
                     {day.dateString}
                     <br />
                     <span className="font-semibold tabular-nums">{day.count}</span> tasks completed
                   </div>
                 </div>
               ))}
            </div>
          </div>

          <div className="rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 flex flex-col max-h-[300px]">
            <h2 className="text-[13px] font-medium text-[var(--cf-conflict)] mb-4">Top missed tasks</h2>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2">
              {data.missedRanked.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No missed tasks! 🎉</p>
              ) : (
                data.missedRanked.slice(0, 10).map((m, i) => (
                  <div key={i} className="flex justify-between text-sm p-2 rounded-lg bg-muted/30">
                    <span className="truncate pr-2">{m.title}</span>
                    <span className="font-semibold" style={{color: COLORS.warning}}>{m.count}x</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ACTIVITY TIMELINE */}
        <div className="rounded-2xl border border-border bg-card p-5">
           <div className="flex items-center justify-between mb-4">
             <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Activity Timeline</h2>
             {filterCategory && (
               <button onClick={() => setFilterCategory(null)} className="text-xs text-indigo-400">Clear filter: {filterCategory}</button>
             )}
           </div>
           <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
              {data.timeline
                .filter(t => !filterCategory || t.category === filterCategory)
                .slice(0, 50).map(t => (
                <div key={t.id} className="flex items-center gap-3 text-sm p-2 rounded-lg hover:bg-muted/30 transition-colors">
                   <div className={`w-2 h-2 rounded-full ${t.completed ? 'bg-green-500' : 'bg-red-500'}`} />
                   <span className="w-24 text-muted-foreground text-xs shrink-0">{new Date(t.date).toLocaleDateString()}</span>
                   <span className="flex-1 truncate" style={{color: t.completed ? COLORS.progress : COLORS.missed}}>{t.title}</span>
                   {t.duration > 0 && <span className="text-xs text-muted-foreground">{t.duration}m</span>}
                </div>
              ))}
              {data.timeline.length > 50 && (
                <p className="text-center text-xs text-muted-foreground py-2">Showing 50 most recent items</p>
              )}
           </div>
        </div>

      </div>
    </div>
  );
}
