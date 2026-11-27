import { apiRequest } from "../../../shared/api/client";

export interface PassportAlertItem {
  client_id: string;
  client_name: string;
  passport_number: string | null;
  passport_expiry: string | null;
  reference_date: string;
  days_remaining: number | null;
  severity: "EXPIRED" | "UNDER_6_MONTHS" | "MISSING_EXPIRY";
  linked_visa_id: string | null;
  linked_visa_reference: string | null;
  destination_country: string | null;
}

export interface DocumentIssueItem {
  code: string;
  label: string;
  status: string;
  is_mandatory: boolean;
  rejection_reason: string | null;
}

export interface VisaSubmissionCheckItem {
  visa_id: string;
  reference_number: string;
  client_name: string;
  destination_country: string;
  visa_type: string;
  stage: string;
  travel_date: string | null;
  passport_number: string | null;
  passport_expiry: string | null;
  passport_days_remaining: number | null;
  passport_valid_6_months: boolean;
  mrz_verified: boolean;
  mandatory_total: number;
  mandatory_verified: number;
  missing_or_unverified_docs: DocumentIssueItem[];
  readiness_status: "READY_FOR_SUBMISSION" | "WARNING_MRZ_OR_EXPIRY" | "BLOCKED_MISSING_DOCS";
  blocking_reasons: string[];
}

export interface ComplianceOverview {
  reference_date: string;
  threshold_days: number;
  passport_alerts_count: number;
  visas_checked_count: number;
  ready_visas_count: number;
  blocked_visas_count: number;
  passport_alerts: PassportAlertItem[];
  visa_checks: VisaSubmissionCheckItem[];
}

export const complianceApi = {
  getOverview: (daysThreshold = 180) =>
    apiRequest<ComplianceOverview>(`/compliance/overview?days_threshold=${daysThreshold}`),
  checkVisaPreSubmission: (visaId: string) =>
    apiRequest<VisaSubmissionCheckItem>(`/compliance/visas/${visaId}/pre-submission-check`),
};