import { apiRequest } from "./apiClient";
import { mapFromServer } from "./TaskService";

export class PartnerService {
  static async generateInviteCode() {
    const res = await apiRequest("/partner/invite", { method: "POST" });
    return res.code;
  }

  static async acceptInvite(_uid, code) {
    const res = await apiRequest("/partner/accept", {
      method: "POST",
      body: { code: code.trim().toUpperCase() },
    });
    return res.partner_id;
  }

  static async disconnectPartner() {
    return apiRequest("/partner/disconnect", { method: "POST" });
  }

  static async getPartnerProfile() {
    try {
      const p = await apiRequest("/partner/profile");
      return {
        ...p,
        displayName: p.display_name,
        profilePicture: p.profile_picture,
      };
    } catch (err) {
      if (err.status === 404) return null;
      throw err;
    }
  }

  static async getPartnerTasks() {
    const tasks = await apiRequest("/partner/tasks");
    return (tasks || []).map((t) => mapFromServer("tasks", t));
  }

  static async reactToPartnerTask(taskId, emoji) {
    return apiRequest(`/partner/tasks/${taskId}/reaction`, {
      method: "POST",
      body: { emoji },
    });
  }
}
