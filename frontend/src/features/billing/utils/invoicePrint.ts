import type { InvoiceItem } from "../api/billingApi";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtTnd(raw: string): string {
  const num = Number(raw);
  return `${Number.isFinite(num) ? num.toFixed(3) : raw} TND`;
}

export function openInvoicePrintableView(invoice: InvoiceItem, autoTriggerPrint = true): void {
  const printWindow = window.open("", "_blank", "width=880,height=980");
  if (!printWindow) {
    throw new Error("La fenêtre d'impression a été bloquée par le navigateur. Autorisez les pop-ups pour ce site.");
  }

  const paymentRows =
    invoice.payments.length > 0
      ? invoice.payments
          .map(
            (p) => `
          <tr>
            <td>${escapeHtml(new Date(p.paid_at).toLocaleString("fr-FR"))}</td>
            <td>${escapeHtml(p.payment_method)}</td>
            <td>${escapeHtml(p.reference ?? "—")}</td>
            <td class="num"><strong>${escapeHtml(fmtTnd(p.amount_tnd))}</strong></td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="4" class="empty">Aucun encaissement enregistré pour le moment.</td></tr>`;

  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Facture ${escapeHtml(invoice.invoice_number)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 28px;
      background: #ffffff;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #1d4ed8;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand { font-size: 20px; font-weight: 700; color: #1d4ed8; }
    .muted { color: #64748b; font-size: 13px; }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 22px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px 16px;
      font-size: 14px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 22px;
      font-size: 14px;
    }
    th, td {
      border-bottom: 1px solid #e2e8f0;
      padding: 10px 8px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      font-weight: 600;
      color: #334155;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .summary-box {
      margin-left: auto;
      width: 340px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 14px 16px;
      background: #f8fafc;
      font-size: 14px;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
    }
    .summary-row.total {
      border-top: 1px solid #cbd5e1;
      margin-top: 6px;
      padding-top: 10px;
      font-size: 16px;
      font-weight: 700;
    }
    .due { color: #b91c1c; font-weight: 700; }
    .paid { color: #15803d; font-weight: 700; }
    .empty { text-align: center; color: #64748b; }
    .toolbar {
      display: flex;
      gap: 10px;
      margin-bottom: 18px;
    }
    button {
      padding: 8px 14px;
      border-radius: 6px;
      border: 1px solid #1d4ed8;
      background: #1d4ed8;
      color: #fff;
      font-weight: 600;
      cursor: pointer;
    }
    button.secondary {
      background: #fff;
      color: #0f172a;
      border-color: #cbd5e1;
    }
    @media print {
      .toolbar { display: none; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" onclick="window.print()">Imprimer / Enregistrer en PDF</button>
    <button type="button" class="secondary" onclick="window.close()">Fermer</button>
  </div>

  <div class="header">
    <div>
      <div class="brand">VisaEnterpriseCRM V2</div>
      <div class="muted">Reçu & Facture d'accompagnement visa (Tunisie)</div>
    </div>
    <div style="text-align: right;">
      <div><strong>Facture : ${escapeHtml(invoice.invoice_number)}</strong></div>
      <div class="muted">Émise le ${escapeHtml(new Date(invoice.created_at).toLocaleDateString("fr-FR"))}</div>
      <div class="muted">Statut : ${escapeHtml(invoice.status)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div>
      <div><strong>Demandeur :</strong> ${escapeHtml(invoice.client_full_name)}</div>
      <div><strong>Dossier Visa :</strong> ${escapeHtml(invoice.visa_reference)}</div>
    </div>
    <div>
      <div><strong>Devise :</strong> ${escapeHtml(invoice.currency)} (Dinar Tunisien)</div>
      <div><strong>Échéance :</strong> ${escapeHtml(invoice.due_date ?? "Non précisée")}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Rubrique</th>
        <th class="num">Montant</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Honoraires agence</td>
        <td class="num">${escapeHtml(fmtTnd(invoice.agency_fee_tnd))}</td>
      </tr>
      <tr>
        <td>Frais consulaires</td>
        <td class="num">${escapeHtml(fmtTnd(invoice.consular_fee_tnd))}</td>
      </tr>
      <tr>
        <td>Frais de service / centre</td>
        <td class="num">${escapeHtml(fmtTnd(invoice.service_fee_tnd))}</td>
      </tr>
    </tbody>
  </table>

  <div class="summary-box">
    <div class="summary-row">
      <span>Total facturé</span>
      <strong>${escapeHtml(fmtTnd(invoice.total_amount_tnd))}</strong>
    </div>
    <div class="summary-row">
      <span>Déjà encaissé</span>
      <span class="paid">${escapeHtml(fmtTnd(invoice.paid_amount_tnd))}</span>
    </div>
    <div class="summary-row total">
      <span>Reste à payer</span>
      <span class="due">${escapeHtml(fmtTnd(invoice.balance_due_tnd))}</span>
    </div>
  </div>

  <h3 style="margin-top: 24px; margin-bottom: 8px; font-size: 15px;">Historique des règlements</h3>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Mode</th>
        <th>Référence</th>
        <th class="num">Montant</th>
      </tr>
    </thead>
    <tbody>
      ${paymentRows}
    </tbody>
  </table>

  ${
    autoTriggerPrint
      ? `<script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 180); });</script>`
      : ""
  }
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}