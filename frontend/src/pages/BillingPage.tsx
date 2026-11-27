import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Download, FileDown, PlusCircle, Printer } from "lucide-react";
import { billingApi, type InvoiceItem } from "../features/billing/api/billingApi";
import { downloadInvoicesCsv } from "../features/billing/utils/invoiceCsv";
import { openInvoicePrintableView } from "../features/billing/utils/invoicePrint";
import { visasApi } from "../features/visas/api/visasApi";
import { queryKeys } from "../shared/query/queryKeys";
import { asArray } from "../shared/utils/safeArray";

type InvoiceStatusFilter = "ALL" | "ISSUED" | "PARTIALLY_PAID" | "PAID";

export function BillingPage() {
  const queryClient = useQueryClient();
  const [visaId, setVisaId] = useState("");
  const [agencyFee, setAgencyFee] = useState("250");
  const [consularFee, setConsularFee] = useState("290");
  const [serviceFee, setServiceFee] = useState("90");
  const [statusFilter, setStatusFilter] = useState<InvoiceStatusFilter>("ALL");
  const [paymentInputs, setPaymentInputs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: rawInvoices, isLoading, error } = useQuery({
    queryKey: ["invoices"],
    queryFn: () => billingApi.listInvoices(),
  });

  const { data: visasData } = useQuery({
    queryKey: queryKeys.visas.list({ page: 1, page_size: 100 }),
    queryFn: () => visasApi.list({ page: 1, page_size: 100 }),
  });

  const invoices = asArray<InvoiceItem>(rawInvoices);
  const visaItems = asArray<{ id: string; reference_number: string; client: { last_name: string } }>(
    visasData?.items
  );

  const filteredInvoices = useMemo(() => {
    if (statusFilter === "ALL") return invoices;
    return invoices.filter((inv) => inv.status === statusFilter);
  }, [invoices, statusFilter]);

  const createInvoiceMutation = useMutation({
    mutationFn: billingApi.createInvoice,
    onSuccess: async () => {
      setVisaId("");
      setFeedback(null);
      await queryClient.invalidateQueries({ queryKey: ["invoices"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (err) => setFeedback((err as Error).message),
  });

  const paymentMutation = useMutation({
    mutationFn: (vars: { invoiceId: string; amount: number }) =>
      billingApi.addPayment(vars.invoiceId, {
        amount_tnd: vars.amount,
        payment_method: "CASH",
        reference: "Encaissement guichet",
      }),
    onSuccess: async () => {
      setFeedback(null);
      await queryClient.invalidateQueries({ queryKey: ["invoices"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (err) => setFeedback((err as Error).message),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createInvoiceMutation.mutate({
      visa_application_id: visaId,
      agency_fee_tnd: Number(agencyFee) || 0,
      consular_fee_tnd: Number(consularFee) || 0,
      service_fee_tnd: Number(serviceFee) || 0,
    });
  };

  const handleOpenPrint = (inv: InvoiceItem, autoPrint: boolean) => {
    try {
      setFeedback(null);
      openInvoicePrintableView(inv, autoPrint);
    } catch (err) {
      setFeedback((err as Error).message);
    }
  };

  const handleExportCsv = () => {
    setFeedback(null);
    downloadInvoicesCsv(filteredInvoices);
  };

  return (
    <section style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.4rem" }}>Facturation & Encaissements (TND)</h1>
          <p style={{ margin: "0.2rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
            {filteredInvoices.length} facture(s) affichée(s) • Honoraires agence, frais consulaires et suivi TND.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
          <select
            aria-label="Filtrer par statut de facture"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as InvoiceStatusFilter)}
            style={{ padding: "0.48rem 0.7rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.85rem" }}
          >
            <option value="ALL">Tous les statuts</option>
            <option value="ISSUED">Émises (ISSUED)</option>
            <option value="PARTIALLY_PAID">Partiellement payées</option>
            <option value="PAID">Payées (PAID)</option>
          </select>

          <button
            type="button"
            disabled={filteredInvoices.length === 0}
            onClick={handleExportCsv}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.5rem 0.85rem",
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              background: filteredInvoices.length === 0 ? "#f1f5f9" : "#ffffff",
              color: filteredInvoices.length === 0 ? "#94a3b8" : "#0f172a",
              fontWeight: 600,
              fontSize: "0.85rem",
              cursor: filteredInvoices.length === 0 ? "not-allowed" : "pointer",
            }}
          >
            <Download size={15} /> Exporter CSV
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ padding: "0.75rem", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c" }}>
          {(error as Error).message}
        </div>
      )}
      {feedback && (
        <div role="alert" style={{ padding: "0.75rem", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c" }}>
          {feedback}
        </div>
      )}

      <form onSubmit={handleCreate} style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "1rem", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "0.75rem", alignItems: "end" }}>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Dossier Visa *
          <select required value={visaId} onChange={(e) => setVisaId(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }}>
            <option value="">-- Sélectionner --</option>
            {visaItems.map((v) => (
              <option key={v.id} value={v.id}>{v.reference_number} — {v.client?.last_name ?? ""}</option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Honoraires Agence (TND)
          <input type="number" step="0.001" min="0" value={agencyFee} onChange={(e) => setAgencyFee(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Frais Consulaires (TND)
          <input type="number" step="0.001" min="0" value={consularFee} onChange={(e) => setConsularFee(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Frais Centre / Service (TND)
          <input type="number" step="0.001" min="0" value={serviceFee} onChange={(e) => setServiceFee(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <button type="submit" disabled={createInvoiceMutation.isPending} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.35rem", padding: "0.55rem 0.9rem", borderRadius: 8, border: "none", background: "#1d4ed8", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
          <PlusCircle size={15} /> Émettre facture
        </button>
      </form>

      {isLoading && <p>Chargement des factures...</p>}

      {!isLoading && filteredInvoices.length === 0 && !error && (
        <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "1.25rem", color: "#64748b", fontSize: "0.9rem" }}>
          Aucune facture correspondant au filtre sélectionné.
        </div>
      )}

      <div style={{ display: "grid", gap: "0.85rem" }}>
        {filteredInvoices.map((inv) => {
          const payVal = paymentInputs[inv.id] ?? "";
          return (
            <div key={inv.id} style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "1rem", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                  <Banknote size={17} color="#15803d" />
                  <strong>{inv.invoice_number}</strong>
                  <span style={{ fontSize: "0.85rem", color: "#475569" }}>• {inv.visa_reference} ({inv.client_full_name})</span>
                  <span style={{ fontSize: "0.75rem", padding: "0.15rem 0.5rem", borderRadius: 999, background: inv.status === "PAID" ? "#dcfce7" : "#fef3c7", color: inv.status === "PAID" ? "#15803d" : "#b45309", fontWeight: 600 }}>
                    {inv.status}
                  </span>
                </div>
                <p style={{ margin: "0.35rem 0 0", fontSize: "0.88rem", color: "#334155" }}>
                  Total : <strong>{Number(inv.total_amount_tnd).toFixed(3)} TND</strong> • Payé : <strong>{Number(inv.paid_amount_tnd).toFixed(3)} TND</strong> • Reste dû : <strong style={{ color: "#b91c1c" }}>{Number(inv.balance_due_tnd).toFixed(3)} TND</strong>
                </p>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", alignItems: "center" }}>
                <button
                  type="button"
                  onClick={() => handleOpenPrint(inv, false)}
                  style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", padding: "0.42rem 0.65rem", borderRadius: 6, border: "1px solid #cbd5e1", background: "#f8fafc", color: "#0f172a", fontWeight: 500, fontSize: "0.82rem", cursor: "pointer" }}
                >
                  <Printer size={14} /> Aperçu imprimable
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenPrint(inv, true)}
                  style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", padding: "0.42rem 0.65rem", borderRadius: 6, border: "1px solid #1d4ed8", background: "#eff6ff", color: "#1d4ed8", fontWeight: 600, fontSize: "0.82rem", cursor: "pointer" }}
                >
                  <FileDown size={14} /> Télécharger PDF
                </button>

                {Number(inv.balance_due_tnd) > 0 && (
                  <>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      placeholder="Montant TND"
                      value={payVal}
                      onChange={(e) => setPaymentInputs((prev) => ({ ...prev, [inv.id]: e.target.value }))}
                      style={{ width: 115, padding: "0.4rem 0.55rem", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Number(payVal || inv.balance_due_tnd);
                        if (amt > 0) paymentMutation.mutate({ invoiceId: inv.id, amount: amt });
                      }}
                      style={{ padding: "0.42rem 0.75rem", borderRadius: 6, border: "none", background: "#15803d", color: "#fff", fontWeight: 600, fontSize: "0.82rem", cursor: "pointer" }}
                    >
                      Encaisser
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}