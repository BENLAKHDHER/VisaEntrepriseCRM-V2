import { apiRequest } from "../../../shared/api/client";

export interface GroupMemberItem {
  id: string;
  client_id: string;
  member_role: string;
  visa_application_id: string | null;
  client: {
    first_name: string;
    last_name: string;
    passport_number: string | null;
  };
}

export interface GroupItem {
  id: string;
  name: string;
  group_type: "FAMILY" | "CORPORATE" | "TOURISM_GROUP";
  destination_country: string;
  travel_date: string | null;
  lead_client_id: string | null;
  notes: string | null;
  members: GroupMemberItem[];
  created_at: string;
}

export const groupsApi = {
  list: (q?: string) => {
    const qs = q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    return apiRequest<GroupItem[]>(`/groups${qs}`);
  },
  create: (payload: {
    name: string;
    group_type: "FAMILY" | "CORPORATE" | "TOURISM_GROUP";
    destination_country: string;
    travel_date?: string | null;
    lead_client_id?: string | null;
    notes?: string | null;
  }) =>
    apiRequest<GroupItem>("/groups", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  addMember: (groupId: string, payload: { client_id: string; member_role: string }) =>
    apiRequest<GroupItem>(`/groups/${groupId}/members`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  removeMember: (groupId: string, memberId: string) =>
    apiRequest<GroupItem>(`/groups/${groupId}/members/${memberId}`, {
      method: "DELETE",
    }),
  remove: (groupId: string) =>
    apiRequest<void>(`/groups/${groupId}`, {
      method: "DELETE",
    }),
};