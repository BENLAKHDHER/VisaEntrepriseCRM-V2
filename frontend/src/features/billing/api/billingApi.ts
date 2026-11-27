import { apiRequest } from "../../../shared/api/client";

export interface InvoicePaymentItem {
  id: string;
  amount_tnd: string;
  payment_method: string;
  reference: string | null;
  paid_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_number: string;
  visa_application_id: string;
  visa_reference: string;
  client_id: string;
  client_full_name: string;
  currency: string;
  agency_fee_tnd: string;
  consular_fee_tnd: string;
  service_fee_tnd: string;
  total_amount_tnd: string;
  paid_amount_tnd: string;
  balance_due_tnd: string;
  status: string;
  due_date: string | null;
  notes: string | null;
  payments: InvoicePaymentItem[];
  created_at: string;
}

export interface DashboardSummary {
  total_clients: number;
  total_visas: number;
  active_slot_alerts: number;
  total_groups: number;
  billed_tnd: string;
  collected_tnd: string;
  balance_due_tnd: string;
}

export const billingApi = {
  listInvoices: () => apiRequest<InvoiceItem[]>("/invoices"),
  createInvoice: (payload: {
    visa_application_id: string;
    agency_fee_tnd: number;
    consular_fee_tnd: number;
    service_fee_tnd: number;
    due_date?: string | null;
    notes?: string | null;
  }) =>
    apiRequest<InvoiceItem>("/invoices", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  addPayment: (
    invoiceId: string,
    payload: { amount_tnd: number; payment_method: "CASH" | "BANK_TRANSFER" | "CARD" | "CHECK"; reference?: string | null }
  ) =>
    apiRequest<InvoiceItem>(`/invoices/${invoiceId}/payments`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getDashboardSummary: () => apiRequest<DashboardSummary>("/dashboard/summary"),
};