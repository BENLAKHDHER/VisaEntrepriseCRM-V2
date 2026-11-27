import type { InvoiceItem } from "../api/billingApi";

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  const needsQuotes = /[;"\r\n]/.test(str);
  const escaped = str.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

function fmtAmount(raw: string): string {
  const num = Number(raw);
  return Number.isFinite(num) ? num.toFixed(3) : raw;
}

export function buildInvoicesCsvContent(invoices: InvoiceItem[]): string {
  const headers = [
    "Numero facture",
    "Reference dossier visa",
    "Client",
    "Devise",
    "Honoraires agence (TND)",
    "Frais consulaires (TND)",
    "Frais service (TND)",
    "Total facture (TND)",
    "Montant encaisse (TND)",
    "Reste a payer (TND)",
    "Statut",
    "Echeance",
    "Nb paiements",
    "Date creation",
  ];

  const rows = invoices.map((inv) => [
    inv.invoice_number,
    inv.visa_reference,
    inv.client_full_name,
    inv.currency,
    fmtAmount(inv.agency_fee_tnd),
    fmtAmount(inv.consular_fee_tnd),
    fmtAmount(inv.service_fee_tnd),
    fmtAmount(inv.total_amount_tnd),
    fmtAmount(inv.paid_amount_tnd),
    fmtAmount(inv.balance_due_tnd),
    inv.status,
    inv.due_date ?? "",
    inv.payments.length,
    inv.created_at,
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(";"),
    ...rows.map((row) => row.map(escapeCsvCell).join(";")),
  ];

  return "\uFEFF" + lines.join("\r\n");
}

export function downloadInvoicesCsv(invoices: InvoiceItem[]): void {
  const csvContent = buildInvoicesCsvContent(invoices);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);

  const link = document.createElement("a");
  link.href = url;
  link.download = `factures-visa-tnd-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}