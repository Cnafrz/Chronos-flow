import { apiRequest } from "./apiClient";
import { SyncService } from "./SyncService";
import toast from "react-hot-toast";

const COLLECTION_TO_ENTITY = {
  tasks: "tasks",
  templates: "templates",
  categories: "categories",
  calendarEvents: "calendar_events",
  goals: "goals",
  notebooks: "notebooks",
  notes: "notes",
};

export function mapFromServer(entity, row) {
  if (!row) return row;
  const base = { ...row };
  if (entity === "tasks") {
    return {
      ...base,
      startTime: row.start_time ?? row.startTime ?? null,
      endTime: row.end_time ?? row.endTime ?? null,
      weeklyTaskId: row.weekly_task_id ?? row.weeklyTaskId ?? null,
      templateId: row.template_id ?? row.templateId ?? null,
    };
  }
  if (entity === "calendar_events") {
    return {
      ...base,
      startTime: row.start_time ?? row.startTime ?? null,
      endTime: row.end_time ?? row.endTime ?? null,
      allDay: row.all_day ?? row.allDay ?? false,
    };
  }
  if (entity === "goals") {
    return {
      ...base,
      targetDate: row.target_date ?? row.targetDate ?? null,
    };
  }
  if (entity === "notes") {
    return {
      ...base,
      notebookId: row.notebook_id ?? row.notebookId ?? null,
    };
  }
  return base;
}

export class TaskService {
  static async pullAll(uid) {
    try {
      const { snapshot } = await SyncService.flushAndPull(uid);
      if (!snapshot) return null;
      return {
        tasks: (snapshot.tasks || []).filter((r) => !r.deleted_at).map((r) => mapFromServer("tasks", r)),
        templates: (snapshot.templates || []).filter((r) => !r.deleted_at),
        categories: (snapshot.categories || []).filter((r) => !r.deleted_at).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
        calendarEvents: (snapshot.calendar_events || []).filter((r) => !r.deleted_at).map((r) => mapFromServer("calendar_events", r)),
        goals: (snapshot.goals || []).filter((r) => !r.deleted_at).map((r) => mapFromServer("goals", r)),
        notebooks: (snapshot.notebooks || []).filter((r) => !r.deleted_at),
        notes: (snapshot.notes || []).filter((r) => !r.deleted_at).map((r) => mapFromServer("notes", r)),
      };
    } catch (error) {
      console.error("Sync pull error:", error);
      const cached = await SyncService.loadSnapshot(uid);
      if (cached) {
        return {
          tasks: (cached.tasks || []).filter((r) => !r.deleted_at).map((r) => mapFromServer("tasks", r)),
          templates: (cached.templates || []).filter((r) => !r.deleted_at),
          categories: (cached.categories || []).filter((r) => !r.deleted_at),
          calendarEvents: (cached.calendar_events || []).filter((r) => !r.deleted_at).map((r) => mapFromServer("calendar_events", r)),
          goals: (cached.goals || []).filter((r) => !r.deleted_at).map((r) => mapFromServer("goals", r)),
          notebooks: (cached.notebooks || []).filter((r) => !r.deleted_at),
          notes: (cached.notes || []).filter((r) => !r.deleted_at).map((r) => mapFromServer("notes", r)),
        };
      }
      return null;
    }
  }

  static async _upsert(entity, id, data) {
    await SyncService.enqueueMutation({ entity, operation: "upsert", id, data });
    if (typeof navigator === "undefined" || navigator.onLine) {
      try {
        await apiRequest(`/entities/${entity}/${id}`, { method: "PUT", body: data });
        // Clear from queue if direct write succeeded
        await SyncService.flushAndPull(data.owner_id || "current").catch(() => {});
      } catch (error) {
        if (!error.status) {
          // Network error — stays queued in IndexedDB for next online flush
          return;
        }
        console.error(`Error saving ${entity}:`, error);
        toast.error("Could not save your changes");
      }
    }
  }

  static async _delete(entity, id) {
    await SyncService.enqueueMutation({ entity, operation: "delete", id, data: {} });
    if (typeof navigator === "undefined" || navigator.onLine) {
      try {
        await apiRequest(`/entities/${entity}/${id}`, { method: "DELETE" });
      } catch (error) {
        if (!error.status) return;
        console.error(`Error deleting ${entity}:`, error);
        toast.error("Could not delete this item");
      }
    }
  }

  static async saveDocument(collectionName, item) {
    const entity = COLLECTION_TO_ENTITY[collectionName] || collectionName;
    return this._upsert(entity, item.id, item);
  }

  static async deleteDocument(collectionName, id) {
    const entity = COLLECTION_TO_ENTITY[collectionName] || collectionName;
    return this._delete(entity, id);
  }

  static async saveTask(task) {
    return this._upsert("tasks", task.id, task);
  }

  static async updateTask(taskId, updates) {
    return this._upsert("tasks", taskId, updates);
  }

  static async deleteTask(taskId) {
    return this._delete("tasks", taskId);
  }

  static async saveCategory(category) {
    return this._upsert("categories", category.id, category);
  }

  static async updateCategory(categoryId, updates) {
    return this._upsert("categories", categoryId, updates);
  }

  static async deleteCategory(categoryId) {
    return this._delete("categories", categoryId);
  }

  static async saveTemplate(template) {
    return this._upsert("templates", template.id, template);
  }

  static async updateTemplate(templateId, updates) {
    return this._upsert("templates", templateId, updates);
  }

  static async deleteTemplate(templateId) {
    return this._delete("templates", templateId);
  }
}
