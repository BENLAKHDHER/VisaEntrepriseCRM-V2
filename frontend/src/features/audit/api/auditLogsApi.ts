import { apiRequest } from "../../../shared/api/client";

export interface AuditLogItem {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

export const auditLogsApi = {
  list: (params?: { entity_type?: string; action?: string; q?: string; limit?: number }) => {
    const search = new URLSearchParams();
    if (params?.entity_type && params.entity_type !== "ALL") {
      search.set("entity_type", params.entity_type);
    }
    if (params?.action && params.action.trim()) {
      search.set("action", params.action.trim());
    }
    if (params?.q && params.q.trim()) {
      search.set("q", params.q.trim());
    }
    if (params?.limit) {
      search.set("limit", String(params.limit));
    }
    const qs = search.toString();
    return apiRequest<AuditLogItem[]>(`/audit-logs${qs ? `?${qs}` : ""}`);
  },
  create: (payload: {
    action: string;
    entity_type: string;
    entity_id?: string | null;
    details?: Record<string, unknown> | null;
  }) =>
    apiRequest<AuditLogItem>("/audit-logs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};