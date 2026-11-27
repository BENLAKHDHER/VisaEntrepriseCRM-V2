import { apiRequest } from "../../../shared/api/client";

export type AppointmentStatus = "WAITING_SLOT" | "BOOKED" | "RESCHEDULED" | "COMPLETED" | "CANCELLED";

export interface AppointmentItem {
  id: string;
  visa_application_id: string;
  visa_reference: string;
  client_full_name: string;
  destination_country: string;
  provider: string;
  center_city: string;
  appointment_at: string | null;
  booking_reference: string | null;
  status: AppointmentStatus;
  alert_active: boolean;
  notes: string | null;
  created_at: string;
}

export const appointmentsApi = {
  list: (params?: { status?: string; alerts_only?: boolean }) => {
    const search = new URLSearchParams();
    if (params?.status) search.set("status", params.status);
    if (params?.alerts_only) search.set("alerts_only", "true");
    const qs = search.toString();
    return apiRequest<AppointmentItem[]>(`/appointments${qs ? `?${qs}` : ""}`);
  },
  create: (payload: {
    visa_application_id: string;
    provider: string;
    center_city: string;
    appointment_at?: string | null;
    booking_reference?: string | null;
    status: AppointmentStatus;
    alert_active: boolean;
    notes?: string | null;
  }) =>
    apiRequest<AppointmentItem>("/appointments", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (
    appointmentId: string,
    payload: {
      appointment_at?: string | null;
      booking_reference?: string | null;
      status?: AppointmentStatus;
      alert_active?: boolean;
    }
  ) =>
    apiRequest<AppointmentItem>(`/appointments/${appointmentId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};