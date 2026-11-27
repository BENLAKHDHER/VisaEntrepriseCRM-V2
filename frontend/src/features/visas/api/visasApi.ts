import { apiRequest } from "../../../shared/api/client";

export type VisaStage =
  | "DRAFT"
  | "DOCUMENTS_PENDING"
  | "UNDER_REVIEW"
  | "READY_FOR_SUBMISSION"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED";

export type PaymentStatus = "PENDING" | "DEPOSIT_PAID" | "PAID";

export interface VisaDocumentItem {
  id: string;
  code: string;
  label: string;
  is_mandatory: boolean;
  status: "MISSING" | "UPLOADED" | "RECEIVED" | "VERIFIED" | "REJECTED";
  file_name: string | null;
  rejection_reason: string | null;
  verified_at: string | null;
}

export interface VisaApplicationItem {
  id: string;
  reference_number: string;
  client_id: string;
  client: {
    id: string;
    first_name: string;
    last_name: string;
    passport_number: string | null;
    nationality: string | null;
    date_of_birth: string | null;
    passport_expiry: string | null;
  };
  assigned_officer_id: string | null;
  destination_country: string;
  visa_type: string;
  stage: VisaStage;
  travel_date: string | null;
  notes: string | null;
  mrz_verified: boolean;
  mrz_data: Record<string, string> | null;
  payment_total?: number | string;
  payment_deposit?: number | string;
  payment_balance?: number | string;
  payment_status?: PaymentStatus;
  payment_currency?: string;
  payment_due_date?: string | null;
  payment_note?: string | null;
  documents: VisaDocumentItem[];
  created_at: string;
  updated_at: string;
}

export interface PaginatedVisas {
  items: VisaApplicationItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface PreSubmissionCheck {
  ready: boolean;
  missing_mandatory_documents: string[];
  rejected_documents: string[];
  mrz_verified: boolean;
}

export const visasApi = {
  list: (params: { q?: string; stage?: string; page?: number; page_size?: number }) => {
    const search = new URLSearchParams();
    if (params.q && params.q.trim()) search.set("q", params.q.trim());
    if (params.stage) search.set("stage", params.stage);
    if (params.page) search.set("page", String(params.page));
    if (params.page_size) search.set("page_size", String(params.page_size));
    const qs = search.toString();
    return apiRequest<PaginatedVisas>(`/visa-applications${qs ? `?${qs}` : ""}`);
  },
  get: (visaId: string) => apiRequest<VisaApplicationItem>(`/visa-applications/${visaId}`),
  update: (
    visaId: string,
    payload: {
      destination_country?: string;
      visa_type?: string;
      travel_date?: string | null;
      notes?: string | null;
      payment_total?: number;
      payment_deposit?: number;
      payment_balance?: number;
      payment_status?: PaymentStatus;
      payment_currency?: string;
      payment_due_date?: string | null;
      payment_note?: string | null;
    }
  ) =>
    apiRequest<VisaApplicationItem>(`/visa-applications/${visaId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  create: (payload: {
    client_id: string;
    destination_country: string;
    visa_type: string;
    travel_date?: string | null;
    notes?: string | null;
  }) =>
    apiRequest<VisaApplicationItem>("/visa-applications", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  parseMrz: (
    visaId: string,
    payload: { line_1: string; line_2: string; sync_client_profile: boolean }
  ) =>
    apiRequest<VisaApplicationItem>(`/visa-applications/${visaId}/mrz`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  regenerateChecklist: (visaId: string) =>
    apiRequest<VisaApplicationItem>(`/visa-applications/${visaId}/checklist/regenerate`, {
      method: "POST",
    }),
  uploadDocument: (visaId: string, docId: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest<VisaApplicationItem>(
      `/visa-applications/${visaId}/documents/${docId}/upload`,
      {
        method: "POST",
        body: formData,
      }
    );
  },
  reviewDocument: (
    visaId: string,
    docId: string,
    decision: "VERIFIED" | "REJECTED",
    rejection_reason?: string
  ) =>
    apiRequest<VisaApplicationItem>(
      `/visa-applications/${visaId}/documents/${docId}/review`,
      {
        method: "PATCH",
        body: JSON.stringify({ decision, rejection_reason }),
      }
    ),
  preSubmissionCheck: (visaId: string) =>
    apiRequest<PreSubmissionCheck>(`/visa-applications/${visaId}/pre-submission-check`),
  transition: (visaId: string, target_stage: VisaStage, override_reason?: string) =>
    apiRequest<VisaApplicationItem>(`/visa-applications/${visaId}/transition`, {
      method: "POST",
      body: JSON.stringify({ target_stage, override_reason }),
    }),
  remove: (visaId: string) =>
    apiRequest<void>(`/visa-applications/${visaId}`, {
      method: "DELETE",
    }),
  verifyDocument: (
    visaId: string,
    documentId: string,
    payload: { status: "VERIFIED" | "REJECTED"; rejection_reason?: string | null }
  ) =>
    apiRequest<VisaApplicationItem>(
      `/visa-applications/${visaId}/documents/${documentId}/verify`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    ),
};