import { create } from "zustand";
import { TaskService } from "../services/TaskService";
import { AuthService } from "../services/AuthService";
import { PartnerService } from "../services/PartnerService";
import { SyncService } from "../services/SyncService";
import { SubscriptionService } from "../services/SubscriptionService";

function uid() {
  return crypto?.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function todayKey() {
  return new Date().toDateString();
}

function todayWeekday() {
  return WEEKDAYS[new Date().getDay()];
}

export const useAppStore = create((set, get) => ({
  user: null,
  userProfile: null,
  tasks: [],
  templates: [],
  categories: [],
  calendarEvents: [],
  goals: [],
  notebooks: [],
  notes: [],
  partnerProfile: null,
  partnerTasks: [],
  partnerId: null,
  partnerTasksLoaded: false,
  subscriptionStatus: null,
  isOffline: typeof navigator !== "undefined" ? !navigator.onLine : false,
  isSyncing: false,
  isLoaded: false,
  _pollInterval: null,
  _onlineBound: false,

  initAuth: () => {
    if (!get()._onlineBound && typeof window !== "undefined") {
      const handleOnline = () => {
        set({ isOffline: false });
        get().syncNow();
      };
      const handleOffline = () => set({ isOffline: true });
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      set({ _onlineBound: true });
    }

    AuthService.initializeAuth((user) => {
      set({ user, userProfile: user });
      if (user) {
        get().subscribeData(user.uid);
      } else {
        get().unsubscribeData();
        set({
          tasks: [],
          templates: [],
          categories: [],
          calendarEvents: [],
          goals: [],
          notebooks: [],
          notes: [],
          partnerTasks: [],
          partnerProfile: null,
          userProfile: null,
          subscriptionStatus: null,
          isLoaded: false,
        });
      }
    });
  },

  syncNow: async () => {
    const user = get().user;
    if (!user || get().isSyncing) return;
    set({ isSyncing: true });
    try {
      const data = await TaskService.pullAll(user.uid);
      if (data) {
        set({ ...data, isLoaded: true });
        get().hydrateTodayInstances();
        import("../services/NotificationService").then(({ NotificationService }) => {
          const settings = get().userProfile?.settings || {};
          const userTimezone = settings.timezone || get().userProfile?.timeZone;
          const reminderMins = Number(settings.reminderDefaultTime ?? 15);
          NotificationService.scheduleTaskReminders(data.tasks, reminderMins, userTimezone);
        });
      }
    } finally {
      set({ isSyncing: false });
    }
  },

  refreshPartner: async () => {
    const user = get().userProfile || get().user;
    if (!user?.partner_id) {
      set({ partnerId: null, partnerProfile: null, partnerTasks: [], partnerTasksLoaded: false });
      return;
    }
    try {
      const [partnerProfile, partnerTasks] = await Promise.all([
        PartnerService.getPartnerProfile(),
        PartnerService.getPartnerTasks(),
      ]);
      const previousTasks = get().partnerTasks;
      const shouldNotify = get().partnerTasksLoaded;
      const newlyCompleted = partnerTasks.filter(
        (task) => task.completed && !previousTasks.find((prev) => prev.id === task.id)?.completed
      );
      set({
        partnerId: user.partner_id,
        partnerProfile,
        partnerTasks,
        partnerTasksLoaded: true,
      });
      if (shouldNotify && newlyCompleted.length) {
        import("../services/NotificationService").then(({ NotificationService }) => {
          newlyCompleted.forEach((task) => NotificationService.notifyPartnerProgress(task));
        });
      }
    } catch (err) {
      console.error("Partner refresh error:", err);
    }
  },

  refreshSubscription: async () => {
    try {
      const status = await SubscriptionService.getStatus();
      set({ subscriptionStatus: status });
    } catch {
      // Offline or unauthenticated
    }
  },

  hydrateTodayInstances: () => {
    const state = get();
    if (!state.tasks || !state.user) return;
    const today = todayKey();
    const todayDow = todayWeekday();

    const weeklyTasksToday = state.tasks.filter(
      (t) => t.type === "weekly_recurring" && t.day_of_week === todayDow
    );
    const existingInstances = new Set(
      state.tasks.filter((t) => t.type === "instance" && t.date === today && t.weeklyTaskId).map((t) => t.weeklyTaskId)
    );

    const missing = weeklyTasksToday.filter((t) => !existingInstances.has(t.id));
    if (missing.length > 0) {
      const newInstances = missing.map((t) => ({
        id: `${t.id}_${today.replace(/\s+/g, "_")}`,
        owner_id: t.owner_id,
        title: t.title,
        type: "instance",
        date: today,
        category: t.category || null,
        duration: t.duration || null,
        startTime: t.startTime || null,
        endTime: t.endTime || null,
        completed: false,
        is_focus: false,
        order: t.order || 0,
        visibility: t.visibility || "private",
        weeklyTaskId: t.id,
      }));
      set({ tasks: [...state.tasks, ...newInstances] });
      newInstances.forEach((inst) => TaskService.saveTask(inst));
    }
  },

  unsubscribeData: () => {
    const interval = get()._pollInterval;
    if (interval) clearInterval(interval);
    set({ _pollInterval: null });
  },

  subscribeData: async (uid) => {
    get().unsubscribeData();
    await get().syncNow();
    await get().refreshPartner();
    await get().refreshSubscription();

    const interval = setInterval(() => {
      if (typeof navigator === "undefined" || navigator.onLine) {
        get().syncNow();
        get().refreshPartner();
      }
    }, 30000);
    set({ _pollInterval: interval });
  },

  togglePartnerReaction: (taskId, emoji) => {
    const { partnerTasks } = get();
    const task = partnerTasks.find((t) => t.id === taskId);
    if (!task) return;
    const currentReaction = task.reaction === emoji ? null : emoji;
    set({
      partnerTasks: partnerTasks.map((t) => (t.id === taskId ? { ...t, reaction: currentReaction } : t)),
    });
    PartnerService.reactToPartnerTask(taskId, currentReaction).catch((err) => {
      console.error("Reaction failed:", err);
    });
  },

  updateUserProfile: async (updates) => {
    const updated = await AuthService.updateProfile(updates);
    set({ user: updated, userProfile: updated });
  },

  updateUserSettings: async (settingsUpdates) => {
    const current = get().userProfile || {};
    const merged = { ...(current.settings || {}), ...settingsUpdates };
    const updated = await AuthService.updateProfile({ settings: merged });
    set({ user: updated, userProfile: updated });
  },

  addCalendarEvent: (event) => {
    const item = { id: uid(), owner_id: get().user?.uid, ...event };
    set({ calendarEvents: [...get().calendarEvents, item] });
    TaskService.saveDocument("calendarEvents", item);
  },
  updateCalendarEvent: (id, updates) => {
    const next = get().calendarEvents.map((event) => (event.id === id ? { ...event, ...updates } : event));
    set({ calendarEvents: next });
    const target = next.find((event) => event.id === id);
    if (target) TaskService.saveDocument("calendarEvents", target);
  },
  deleteCalendarEvent: (id) => {
    set({ calendarEvents: get().calendarEvents.filter((event) => event.id !== id) });
    TaskService.deleteDocument("calendarEvents", id);
  },
  logGoalProgress: (goalId, nextProgress, isCompleted) => {
    const next = get().goals.map((g) =>
      g.id === goalId ? { ...g, progress: nextProgress, completed: isCompleted } : g
    );
    set({ goals: next });
    const target = next.find((g) => g.id === goalId);
    if (target) TaskService.saveDocument("goals", target);
  },
  addGoal: (goal) => {
    const item = { id: uid(), owner_id: get().user?.uid, ...goal };
    set({ goals: [...get().goals, item] });
    TaskService.saveDocument("goals", item);
  },
  deleteGoal: (id) => {
    set({ goals: get().goals.filter((goal) => goal.id !== id) });
    TaskService.deleteDocument("goals", id);
  },
  addNotebook: (name) => {
    const item = { id: uid(), owner_id: get().user?.uid, name };
    set({ notebooks: [...get().notebooks, item] });
    TaskService.saveDocument("notebooks", item);
  },
  saveNote: (note) => {
    const item = { id: note.id || uid(), owner_id: get().user?.uid, ...note };
    set({ notes: [...get().notes.filter((current) => current.id !== item.id), item] });
    TaskService.saveDocument("notes", item);
  },
  deleteNote: (id) => {
    set({ notes: get().notes.filter((note) => note.id !== id) });
    TaskService.deleteDocument("notes", id);
  },

  // ---- Category Actions ----
  addCategory: (name, color, icon) => {
    const categories = get().categories;
    const newCategory = {
      id: uid(),
      owner_id: get().user?.uid,
      name,
      color,
      icon,
      order: categories.length,
    };
    set({ categories: [...categories, newCategory] });
    TaskService.saveCategory(newCategory);
  },

  updateCategory: (id, updates) => {
    set({ categories: get().categories.map((c) => (c.id === id ? { ...c, ...updates } : c)) });
    TaskService.updateCategory(id, updates);
  },

  deleteCategory: (id) => {
    set({ categories: get().categories.filter((c) => c.id !== id) });
    TaskService.deleteCategory(id);
  },

  reorderCategories: (newOrderItems) => {
    const updated = newOrderItems.map((c, idx) => ({ ...c, order: idx }));
    set({ categories: updated });
    updated.forEach((c) => TaskService.updateCategory(c.id, { order: c.order }));
  },

  // ---- Task Actions ----
  toggleTask: (id) => {
    const task = get().tasks.find((t) => t.id === id);
    if (task) {
      set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)) });
      TaskService.updateTask(id, { completed: !task.completed });
      return;
    }
    if (typeof id === "string" && id.startsWith("calendar-")) {
      const ev = get().calendarEvents.find((e) => id.startsWith(`calendar-${e.id}-`));
      if (ev) {
        get().updateCalendarEvent(ev.id, { completed: !ev.completed });
      }
    }
  },

  updateTask: (id, patch) => {
    const state = get();
    if (typeof id === "string" && id.startsWith("calendar-")) {
      const ev = state.calendarEvents.find((e) => id.startsWith(`calendar-${e.id}-`));
      if (ev) get().updateCalendarEvent(ev.id, patch);
      return;
    }
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    set({ tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
    TaskService.updateTask(id, patch);
  },

  toggleFocus: (id) => {
    const state = get();
    const task = state.tasks.find((t) => t.id === id);
    if (!task) {
      if (typeof id === "string" && id.startsWith("calendar-")) {
        const ev = state.calendarEvents.find((e) => id.startsWith(`calendar-${e.id}-`));
        if (!ev) return;
        if (!ev.is_focus) {
          const currentFocusCount =
            state.tasks.filter((t) => t.is_focus && !t.completed).length +
            state.calendarEvents.filter((e) => e.is_focus && !e.completed).length;
          if (currentFocusCount >= 3) {
            import("react-hot-toast").then(({ toast }) => {
              toast.error("You can only have 3 tasks in Focus at a time.", { id: "focus-limit" });
            });
            return;
          }
        }
        get().updateCalendarEvent(ev.id, { is_focus: !ev.is_focus });
      }
      return;
    }

    if (!task.is_focus) {
      const currentFocusCount = state.tasks.filter((t) => t.is_focus && !t.completed).length;
      if (currentFocusCount >= 3) {
        import("react-hot-toast").then(({ toast }) => {
          toast.error("You can only have 3 tasks in Focus at a time.", { id: "focus-limit" });
        });
        return;
      }
    }

    set({ tasks: state.tasks.map((t) => (t.id === id ? { ...t, is_focus: !t.is_focus } : t)) });
    TaskService.updateTask(id, { is_focus: !task.is_focus });
  },

  toggleTaskVisibility: (id) => {
    const state = get();
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    const nextVis = task.visibility === "shared" ? "private" : "shared";
    set({ tasks: state.tasks.map((t) => (t.id === id ? { ...t, visibility: nextVis } : t)) });
    TaskService.updateTask(id, { visibility: nextVis });
  },

  addFlexibleToToday: (templateId) => {
    const tpl = get().templates.find((t) => t.id === templateId);
    if (!tpl) return;

    const today = todayKey();
    const existing = get().tasks.find(
      (t) => t.templateId === templateId && t.date === today && t.source === "flexible"
    );
    if (existing) return;

    const newTask = {
      id: uid(),
      owner_id: get().user?.uid,
      templateId: tpl.id,
      source: "flexible",
      title: tpl.title,
      type: "instance",
      date: today,
      category: tpl.category || null,
      duration: tpl.duration || null,
      completed: false,
      is_focus: false,
      visibility: "private",
    };

    set({ tasks: [...get().tasks, newTask] });
    TaskService.saveTask(newTask);
  },

  removeFlexibleFromToday: (taskId) => {
    set({ tasks: get().tasks.filter((t) => t.id !== taskId) });
    TaskService.deleteTask(taskId);
  },

  addTaskToToday: (title, extra = {}) => {
    const today = todayKey();
    const newTask = {
      id: uid(),
      owner_id: get().user?.uid,
      source: extra.source || "quick_capture",
      title,
      type: "instance",
      date: extra.date || today,
      category: extra.category || null,
      duration: extra.duration || null,
      startTime: extra.start_time || extra.startTime || null,
      endTime: extra.end_time || extra.endTime || null,
      priority: extra.priority || 2,
      completed: false,
      is_focus: Boolean(extra.is_focus),
      visibility: "private",
    };

    set({ tasks: [...get().tasks, newTask] });
    TaskService.saveTask(newTask);
    return newTask;
  },

  reorderToday: (newOrderItems) => {
    const state = get();
    const updated = newOrderItems.map((t, idx) => ({ ...t, order: idx }));
    const taskUpdates = updated.filter((u) => !String(u.id).startsWith("calendar-"));
    const calOrderMap = new Map();
    updated.forEach((u) => {
      if (String(u.id).startsWith("calendar-") && u.calendarEventId) {
        calOrderMap.set(u.calendarEventId, u.order);
      }
    });

    set({
      tasks: state.tasks.map((t) => taskUpdates.find((u) => u.id === t.id) || t),
      calendarEvents: calOrderMap.size
        ? state.calendarEvents.map((ev) =>
            calOrderMap.has(ev.id) ? { ...ev, order: calOrderMap.get(ev.id) } : ev
          )
        : state.calendarEvents,
    });

    taskUpdates.forEach((t) => TaskService.updateTask(t.id, { order: t.order }));
    calOrderMap.forEach((order, evId) => {
      const target = state.calendarEvents.find((ev) => ev.id === evId);
      if (target) state.updateCalendarEvent(evId, { order });
    });
  },

  // ---- Template Actions ----
  addTemplate: () => {
    const newTpl = {
      id: uid(),
      owner_id: get().user?.uid,
      title: "New task",
      category: null,
      duration: null,
      visibility: "private",
    };
    set({ templates: [...get().templates, newTpl] });
    TaskService.saveTemplate(newTpl);
  },

  updateTemplate: (id, patch) => {
    set({ templates: get().templates.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
    TaskService.updateTemplate(id, patch);
  },

  deleteTemplate: (id) => {
    set({ templates: get().templates.filter((t) => t.id !== id) });
    TaskService.deleteTemplate(id);
  },

  reorderTemplates: (items) => {
    const updated = items.map((t, idx) => ({ ...t, order: idx }));
    set({ templates: updated });
    updated.forEach((t) => TaskService.updateTemplate(t.id, { order: t.order }));
  },

  // ---- Weekly Actions ----
  addWeeklyTask: (day) => {
    const newTask = {
      id: uid(),
      owner_id: get().user?.uid,
      title: "New task",
      startTime: "09:00",
      endTime: "10:00",
      category: null,
      duration: null,
      type: "weekly_recurring",
      day_of_week: day,
      visibility: "private",
    };
    set({ tasks: [...get().tasks, newTask] });
    TaskService.saveTask(newTask);
  },

  updateWeeklyTask: (id, patch) => {
    const propagatedFields = ["title", "category", "duration", "startTime", "endTime"];
    const instancePatch = Object.fromEntries(
      Object.entries(patch).filter(([key]) => propagatedFields.includes(key))
    );
    set({
      tasks: get().tasks.map((task) => {
        if (task.id === id) return { ...task, ...patch };
        if (task.weeklyTaskId === id && task.date === todayKey()) return { ...task, ...instancePatch };
        return task;
      }),
    });
    TaskService.updateTask(id, patch);
    if (Object.keys(instancePatch).length) {
      get()
        .tasks.filter((task) => task.weeklyTaskId === id && task.date === todayKey())
        .forEach((task) => TaskService.updateTask(task.id, instancePatch));
    }
  },

  deleteWeeklyTask: (id) => {
    const relatedInstanceIds = get()
      .tasks.filter((task) => task.weeklyTaskId === id && task.date === todayKey())
      .map((task) => task.id);
    set({
      tasks: get().tasks.filter((task) => task.id !== id && !relatedInstanceIds.includes(task.id)),
    });
    TaskService.deleteTask(id);
    relatedInstanceIds.forEach((taskId) => TaskService.deleteTask(taskId));
  },

  reorderWeekly: (_day, items) => {
    const updated = items.map((t, idx) => ({ ...t, order: idx }));
    set({ tasks: get().tasks.map((t) => updated.find((u) => u.id === t.id) || t) });
    updated.forEach((t) => TaskService.updateTask(t.id, { order: t.order }));
  },
}));
