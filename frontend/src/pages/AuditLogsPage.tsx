import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, PlusCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { auditLogsApi, type AuditLogItem } from "../features/audit/api/auditLogsApi";
import { asArray } from "../shared/utils/safeArray";

const ENTITY_TYPES = [
  "ALL",
  "VISA_APPLICATION",
  "CLIENT",
  "INVOICE",
  "APPOINTMENT",
  "GROUP",
  "AUTH",
  "COMPLIANCE_CHECK",
];

function exportAuditCsv(logs: AuditLogItem[]) {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ["Date", "Acteur", "Action", "Type entite", "ID entite", "Adresse IP", "Details"];
  const lines = [
    header.join(";"),
    ...logs.map((l) =>
      [l.created_at, l.actor_email ?? "Système", l.action, l.entity_type, l.entity_id ?? "", l.ip_address ?? "", l.details ?? ""]
        .map(esc)
        .join(";")
    ),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `audit-logs-visacrm-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AuditLogsPage() {
  const queryClient = useQueryClient();
  const [entityType, setEntityType] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [manualAction, setManualAction] = useState("SUPERVISOR_CHECK");
  const [manualEntityType, setManualEntityType] = useState("COMPLIANCE_CHECK");
  const [manualEntityId, setManualEntityId] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: rawLogs, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["audit-logs", { entityType, searchQuery }],
    queryFn: () =>
      auditLogsApi.list({
        entity_type: entityType,
        q: searchQuery,
        limit: 150,
      }),
  });

  const logs = asArray<AuditLogItem>(rawLogs);

  const createMutation = useMutation({
    mutationFn: auditLogsApi.create,
    onSuccess: async () => {
      setManualEntityId("");
      setManualNote("");
      setFeedback(null);
      await queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
    },
    onError: (err) => setFeedback((err as Error).message),
  });

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      action: manualAction,
      entity_type: manualEntityType,
      entity_id: manualEntityId.trim() || null,
      details: manualNote.trim() ? { note: manualNote.trim() } : null,
    });
  };

  return (
    <section style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.4rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <ShieldCheck size={22} color="#1d4ed8" /> Journal d'Audit & Traçabilité
          </h1>
          <p style={{ margin: "0.2rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
            {logs.length} événement(s) tracé(s) • Historique horodaté des opérations sensibles du CRM.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={() => refetch()}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.48rem 0.75rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}
          >
            <RefreshCw size={14} /> {isFetching ? "Actualisation..." : "Actualiser"}
          </button>

          <button
            type="button"
            disabled={logs.length === 0}
            onClick={() => exportAuditCsv(logs)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.48rem 0.85rem",
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              background: logs.length === 0 ? "#f1f5f9" : "#fff",
              color: logs.length === 0 ? "#94a3b8" : "#0f172a",
              fontSize: "0.85rem",
              fontWeight: 600,
              cursor: logs.length === 0 ? "not-allowed" : "pointer",
            }}
          >
            <Download size={15} /> Exporter CSV
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ padding: "0.75rem", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c" }}>
          Erreur de chargement : {(error as Error).message}
        </div>
      )}

      {feedback && (
        <div role="alert" style={{ padding: "0.75rem", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c" }}>
          {feedback}
        </div>
      )}

      {/* Filtres */}
      <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "0.9rem", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0.75rem" }}>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Type d'entité
          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }}
          >
            {ENTITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "ALL" ? "Toutes les entités" : t}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Recherche (acteur, action, référence)
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ex: admin@visacrm.tn, TRANSITION, MRZ..."
            style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }}
          />
        </label>
      </div>

      {/* Consignation d'un contrôle manuel */}
      <form
        onSubmit={handleManualSubmit}
        style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "0.9rem", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "0.75rem", alignItems: "end" }}
      >
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Action
          <input required value={manualAction} onChange={(e) => setManualAction(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Entité
          <select value={manualEntityType} onChange={(e) => setManualEntityType(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }}>
            {ENTITY_TYPES.filter((t) => t !== "ALL").map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Réf / ID cible
          <input value={manualEntityId} onChange={(e) => setManualEntityId(e.target.value)} placeholder="Ex: VISA-2026-0001" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Observation / Note
          <input value={manualNote} onChange={(e) => setManualNote(e.target.value)} placeholder="Contrôle conformité effectué" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <button
          type="submit"
          disabled={createMutation.isPending}
          style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.35rem", padding: "0.55rem 0.9rem", borderRadius: 8, border: "none", background: "#0f172a", color: "#fff", fontWeight: 600, cursor: "pointer" }}
        >
          <PlusCircle size={15} /> Consigner
        </button>
      </form>

      {isLoading && <p>Chargement du journal d'audit...</p>}

      <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
              <th style={{ padding: "0.75rem" }}>Horodatage</th>
              <th style={{ padding: "0.75rem" }}>Acteur</th>
              <th style={{ padding: "0.75rem" }}>Action</th>
              <th style={{ padding: "0.75rem" }}>Entité</th>
              <th style={{ padding: "0.75rem" }}>Détails</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: "1.5rem", textAlign: "center", color: "#64748b" }}>
                  Aucun événement d'audit trouvé pour ces critères.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "0.75rem", whiteSpace: "nowrap", color: "#475569" }}>
                    {new Date(log.created_at).toLocaleString("fr-FR")}
                  </td>
                  <td style={{ padding: "0.75rem" }}>
                    <strong>{log.actor_email ?? "Système"}</strong>
                    {log.ip_address && <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>{log.ip_address}</div>}
                  </td>
                  <td style={{ padding: "0.75rem" }}>
                    <span style={{ padding: "0.2rem 0.55rem", borderRadius: 999, fontSize: "0.76rem", fontWeight: 600, background: "#eff6ff", color: "#1d4ed8" }}>
                      {log.action}
                    </span>
                  </td>
                  <td style={{ padding: "0.75rem" }}>
                    <span style={{ fontWeight: 600 }}>{log.entity_type}</span>
                    {log.entity_id && <span style={{ color: "#64748b" }}> • {log.entity_id}</span>}
                  </td>
                  <td style={{ padding: "0.75rem", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "0.78rem", color: "#334155" }}>
                    {log.details ? JSON.stringify(log.details) : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}