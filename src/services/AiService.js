import { apiRequest } from "./apiClient";

export class AiService {
  static async parseNaturalTask(text, date = null) {
    return apiRequest("/ai/parse-task", {
      method: "POST",
      body: { text, date },
    });
  }

  static async suggestToday(today = null) {
    const qs = today ? `?today=${encodeURIComponent(today)}` : "";
    return apiRequest(`/ai/suggest-today${qs}`);
  }

  static async getWeeklySummary() {
    return apiRequest("/ai/weekly-summary");
  }
}
