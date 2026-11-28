import { apiRequest } from "../../../shared/api/client";

export interface ClientItem {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  nationality: string | null;
  date_of_birth: string | null;
  national_id: string | null;
  passport_number: string | null;
  passport_issue_date: string | null;
  passport_expiry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedClients {
  items: ClientItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ClientPayload {
  first_name: string;
  last_name: string;
  email?: string | null;
  phone?: string | null;
  nationality?: string | null;
  date_of_birth?: string | null;
  national_id?: string | null;
  passport_number?: string | null;
  passport_issue_date?: string | null;
  passport_expiry?: string | null;
  notes?: string | null;
}

export const clientsApi = {
  list: (params: { q?: string; page?: number; page_size?: number }) => {
    const search = new URLSearchParams();
    if (params.q && params.q.trim()) search.set("q", params.q.trim());
    if (params.page) search.set("page", String(params.page));
    if (params.page_size) search.set("page_size", String(params.page_size));
    const qs = search.toString();
    return apiRequest<PaginatedClients>(`/clients${qs ? `?${qs}` : ""}`);
  },
  create: (payload: ClientPayload) =>
    apiRequest<ClientItem>("/clients", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (clientId: string, payload: Partial<ClientPayload>) =>
    apiRequest<ClientItem>(`/clients/${clientId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  remove: (clientId: string) =>
    apiRequest<void>(`/clients/${clientId}`, {
      method: "DELETE",
    }),
};