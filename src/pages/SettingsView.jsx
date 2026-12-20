import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "@/store/useAppStore";
import { useTheme } from "@/hooks/useTheme";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { Bell, Plus, Trash2, GripVertical, RefreshCw } from "lucide-react";
import { SubscriptionService } from "@/services/SubscriptionService";
import { NotificationService } from "@/services/NotificationService";
import toast from "react-hot-toast";

const PRESET_COLORS = [
  "#38BDF8", "#F472B6", "#A78BFA", "#FB923C",
  "#34D399", "#F87171", "#4ADE80",
];

export default function SettingsView() {
  const navigate = useNavigate();
  const {
    userProfile,
    updateUserSettings,
    categories,
    addCategory,
    updateCategory,
    deleteCategory,
    reorderCategories,
    subscriptionStatus,
    refreshSubscription,
    isOffline,
    isSyncing,
    syncNow,
  } = useAppStore();
  const { theme, setTheme } = useTheme();
  const settings = userProfile?.settings || {};
  const isWeb = SubscriptionService.isWebPlatform();

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]);
  const [newIcon, setNewIcon] = useState("●");
  const [error, setError] = useState("");
  const [provider, setProvider] = useState("zarinpal");
  const [testingNotif, setTestingNotif] = useState(false);

  useEffect(() => {
    const hash = window.location.hash || "";
    const queryIdx = hash.indexOf("?");
    if (queryIdx === -1) return;
    const params = new URLSearchParams(hash.slice(queryIdx + 1));
    const tx = params.get("tx");
    if (tx) {
      SubscriptionService.verifyCheckout(tx)
        .then(() => {
          toast.success("Subscription activated!");
          refreshSubscription();
          window.history.replaceState(null, "", "#/settings");
        })
        .catch((err) => toast.error(err.message || "Payment verification failed"));
    }
  }, [refreshSubscription]);

  const handleAdd = () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setError("Name is required");
      return;
    }
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setError("Category already exists");
      return;
    }
    addCategory(trimmed, newColor, newIcon);
    setNewName("");
    setError("");
  };

  const handleTestNotification = async () => {
    setTestingNotif(true);
    try {
      const ok = await NotificationService.sendTestNotification();
      if (ok) toast.success("Test notification sent");
      else toast.error("Notifications are blocked in your browser");
    } finally {
      setTestingNotif(false);
    }
  };

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(categories);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    reorderCategories(items);
  };

  const subPill = subscriptionStatus
    ? `${subscriptionStatus.status === "trial" ? "Demo" : subscriptionStatus.plan} · ${subscriptionStatus.days_remaining}d left`
    : "Demo · 14d left";

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[28px] font-semibold tracking-tight text-foreground">
          Settings
        </h1>
      </header>

      {/* Top Grid: Appearance & Calendar | Subscription & Sync */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 space-y-5">
          <h2 className="text-[16px] font-semibold text-foreground">Appearance &amp; Calendar</h2>

          <div>
            <p className="text-[12px] text-muted-foreground mb-2">Theme</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
                { value: "system", label: "System" },
              ].map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTheme(value)}
                  className={`rounded-[10px] border py-2 text-[13px] font-medium transition-colors ${
                    theme === value
                      ? "bg-[var(--cf-mint)] border-[var(--cf-mint)] text-[var(--cf-mint-ink)] font-semibold"
                      : "border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="cal-system" className="block text-[12px] text-muted-foreground mb-2">
              Calendar system
            </label>
            <select
              id="cal-system"
              value={settings.calendarSystem || "jalali"}
              onChange={(e) => updateUserSettings({ calendarSystem: e.target.value })}
              className="w-full border border-[var(--cf-border-default)] bg-background px-3 py-2.5 text-[13px] text-foreground"
            >
              <option value="jalali">Persian (Jalali)</option>
              <option value="gregorian">Gregorian</option>
            </select>
          </div>

          <div className="pt-2 border-t border-[var(--cf-border-subtle)] grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="day-start" className="block text-[12px] text-muted-foreground mb-1.5">
                Wake time
              </label>
              <input
                id="day-start"
                type="time"
                dir="ltr"
                value={settings.dayStart || "08:00"}
                onChange={(e) => updateUserSettings({ dayStart: e.target.value })}
                className="w-full rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3 py-2 font-mono text-[13px] text-foreground tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="day-end" className="block text-[12px] text-muted-foreground mb-1.5">
                End of day
              </label>
              <input
                id="day-end"
                type="time"
                dir="ltr"
                value={settings.dayEnd || "00:00"}
                onChange={(e) => updateUserSettings({ dayEnd: e.target.value })}
                className="w-full rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3 py-2 font-mono text-[13px] text-foreground tabular-nums"
              />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground -mt-3">
            Used to calculate total and remaining free time for suggestions and the Timeline end marker
          </p>
        </section>

        <section className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-foreground">Subscription &amp; Sync</h2>
              <span
                dir="ltr"
                className="rounded-full border border-[var(--cf-amber-border)] bg-[var(--cf-amber-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--cf-amber)] tabular-nums"
              >
                {subPill}
              </span>
            </div>

            {isWeb ? (
              <div>
                <label htmlFor="payment-gw" className="block text-[12px] text-muted-foreground mb-2">
                  Payment Gateway
                </label>
                <select
                  id="payment-gw"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full border border-[var(--cf-border-default)] bg-background px-3 py-2.5 text-[13px] text-foreground"
                >
                  <option value="zarinpal">Zarinpal (IRR)</option>
                  <option value="stripe">Stripe (USD)</option>
                  <option value="mock">Mock (Local Test)</option>
                </select>
              </div>
            ) : (
              <p className="text-[12px] text-muted-foreground">
                Billing is managed on the web app. This device reads your active plan automatically.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => syncNow()}
              disabled={isOffline || isSyncing}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--cf-mint)] px-4 py-2 text-[13px] font-semibold text-[var(--cf-mint-ink)] hover:opacity-90 disabled:opacity-50 transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              <span>{isOffline ? "Offline" : isSyncing ? "Syncing..." : "Sync Now"}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/account")}
              className="rounded-full border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] px-4 py-2 text-[13px] font-medium text-foreground hover:border-[var(--cf-mint-border)] transition-colors"
            >
              Upgrade Plan
            </button>
          </div>
        </section>
      </div>

      {/* Notifications */}
      <section className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--cf-mint-soft)] text-[var(--cf-mint)]">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">Task reminders</h2>
              <p className="text-[12px] text-muted-foreground">
                Notify before scheduled tasks start.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Reminder lead time"
              value={String(settings.reminderDefaultTime ?? 15)}
              onChange={(e) => updateUserSettings({ reminderDefaultTime: Number(e.target.value) })}
              className="border border-[var(--cf-border-default)] bg-background px-3 py-2 text-[13px] text-foreground"
            >
              <option value="0">At start time</option>
              <option value="5">5 min before</option>
              <option value="10">10 min before</option>
              <option value="15">15 min before</option>
              <option value="30">30 min before</option>
            </select>
            <button
              type="button"
              onClick={handleTestNotification}
              disabled={testingNotif}
              className="rounded-[10px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-2)] px-3.5 py-2 text-[13px] font-medium text-foreground hover:border-[var(--cf-mint-border)] transition-colors disabled:opacity-50"
            >
              Test notification
            </button>
          </div>
        </div>
      </section>

      {/* Custom Categories — matches Stitch screenshot */}
      <section className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 space-y-4">
        <h2 className="text-[16px] font-semibold text-foreground">Custom Categories</h2>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            type="text"
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            maxLength={2}
            aria-label="Category icon"
            className="w-11 shrink-0 rounded-[10px] border border-[var(--cf-border-default)] bg-background text-center py-2 text-[14px] outline-none focus:border-[var(--cf-mint-border)]"
          />
          <input
            type="text"
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="New category..."
            className="flex-1 rounded-[10px] border border-[var(--cf-border-default)] bg-background px-3.5 py-2 text-[13px] text-foreground placeholder:text-muted-foreground/70 outline-none focus:border-[var(--cf-mint-border)]"
          />
          <div className="flex items-center gap-1.5 flex-wrap">
            {PRESET_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Select color ${color}`}
                onClick={() => setNewColor(color)}
                className={`h-6 w-6 rounded-full transition-transform ${
                  newColor === color ? "ring-2 ring-white ring-offset-2 ring-offset-[var(--cf-surface-1)] scale-105" : ""
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={handleAdd}
            aria-label="Add category"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {error && <p className="text-[12px] text-destructive">{error}</p>}

        {categories.length > 0 && (
          <DragDropContext onDragEnd={onDragEnd}>
            <Droppable droppableId="categories">
              {(provided) => (
                <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-2 pt-1">
                  {categories.map((cat, index) => (
                    <Draggable key={cat.id} draggableId={cat.id} index={index}>
                      {(prov) => (
                        <div
                          ref={prov.innerRef}
                          {...prov.draggableProps}
                          className="flex items-center gap-3 rounded-[10px] border border-[var(--cf-border-subtle)] bg-[var(--cf-surface-2)] px-3 py-2 group"
                        >
                          <span {...prov.dragHandleProps} className="cursor-grab text-muted-foreground/40 hover:text-muted-foreground">
                            <GripVertical className="w-4 h-4" />
                          </span>
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color || "var(--cf-mint)" }}
                          />
                          <input
                            type="text"
                            value={cat.name}
                            onChange={(e) => updateCategory(cat.id, { name: e.target.value })}
                            className="flex-1 bg-transparent text-[13px] text-foreground outline-none min-w-0"
                          />
                          <button
                            type="button"
                            onClick={() => deleteCategory(cat.id)}
                            aria-label={`Delete ${cat.name}`}
                            className="rounded-[8px] p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        )}
      </section>
    </div>
  );
}
