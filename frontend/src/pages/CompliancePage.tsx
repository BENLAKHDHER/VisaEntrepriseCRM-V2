import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, FileWarning, RefreshCw, ShieldAlert } from "lucide-react";
import {
  complianceApi,
  type PassportAlertItem,
  type VisaSubmissionCheckItem,
} from "../features/compliance/api/complianceApi";
import { auditLogsApi } from "../features/audit/api/auditLogsApi";
import { asArray } from "../shared/utils/safeArray";

export function CompliancePage() {
  const queryClient = useQueryClient();
  const [filterMode, setFilterMode] = useState<"ALL" | "ISSUES_ONLY">("ALL");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["compliance-overview"],
    queryFn: () => complianceApi.getOverview(180),
  });

  const logCheckMutation = useMutation({
    mutationFn: (check: VisaSubmissionCheckItem) =>
      auditLogsApi.create({
        action: "PRE_SUBMISSION_CHECK",
        entity_type: "VISA_APPLICATION",
        entity_id: check.reference_number,
        details: {
          readiness_status: check.readiness_status,
          passport_days_remaining: check.passport_days_remaining,
          missing_docs_count: check.missing_or_unverified_docs.length,
        },
      }),
    onSuccess: async (_res, check) => {
      setFeedback(`Contrôle pré-dépôt consigné dans le journal d'audit pour ${check.reference_number}.`);
      await queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
    },
    onError: (err) => setFeedback((err as Error).message),
  });

  const passportAlerts = asArray<PassportAlertItem>(data?.passport_alerts);
  const visaChecks = asArray<VisaSubmissionCheckItem>(data?.visa_checks);
  const visibleChecks =
    filterMode === "ISSUES_ONLY"
      ? visaChecks.filter((v) => v.readiness_status !== "READY_FOR_SUBMISSION")
      : visaChecks;

  return (
    <section style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.4rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <ShieldAlert size={22} color="#b45309" /> Conformité Passeports (&lt; 6 mois) &amp; Pré-dépôt
          </h1>
          <p style={{ margin: "0.2rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
            Seuil consulaire : 180 jours (~6 mois) • Vérification automatique des dates d'expiration et pièces obligatoires.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as "ALL" | "ISSUES_ONLY")}
            style={{ padding: "0.48rem 0.7rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.85rem" }}
          >
            <option value="ALL">Tous les dossiers ({visaChecks.length})</option>
            <option value="ISSUES_ONLY">Alertes &amp; blocages uniquement</option>
          </select>

          <button
            type="button"
            onClick={() => refetch()}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.48rem 0.75rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}
          >
            <RefreshCw size={14} /> {isFetching ? "Actualisation..." : "Recalculer"}
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "0.85rem" }}>
        <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #fecaca", padding: "1rem" }}>
          <div style={{ fontSize: "0.8rem", color: "#b91c1c", fontWeight: 600 }}>ALERTES PASSEPORTS (&lt; 6 MOIS / EXPIRÉS)</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "#991b1b", marginTop: "0.2rem" }}>
            {data?.passport_alerts_count ?? 0}
          </div>
        </div>
        <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #fde68a", padding: "1rem" }}>
          <div style={{ fontSize: "0.8rem", color: "#b45309", fontWeight: 600 }}>DOSSIERS AVEC POINTS DE VIGILANCE</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "#92400e", marginTop: "0.2rem" }}>
            {data?.blocked_visas_count ?? 0}
          </div>
        </div>
        <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #bbf7d0", padding: "1rem" }}>
          <div style={{ fontSize: "0.8rem", color: "#15803d", fontWeight: 600 }}>DOSSIERS PRÊTS AU DÉPÔT</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "#166534", marginTop: "0.2rem" }}>
            {data?.ready_visas_count ?? 0}
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ padding: "0.75rem", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c" }}>
          Erreur de chargement : {(error as Error).message}
        </div>
      )}

      {feedback && (
        <div style={{ padding: "0.75rem", borderRadius: 8, background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", fontSize: "0.9rem" }}>
          {feedback}
        </div>
      )}

      {isLoading && <p>Analyse de conformité en cours...</p>}

      {/* Section 1 : Alertes passeports */}
      <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "1rem" }}>
        <h2 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
          <AlertTriangle size={18} color="#dc2626" /> Passeports expirés, manquants ou à moins de 6 mois ({passportAlerts.length})
        </h2>

        {passportAlerts.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.9rem" }}>
            Aucun passeport sous le seuil de 6 mois détecté sur les clients actifs.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                  <th style={{ padding: "0.65rem" }}>Demandeur</th>
                  <th style={{ padding: "0.65rem" }}>Passeport</th>
                  <th style={{ padding: "0.65rem" }}>Expiration</th>
                  <th style={{ padding: "0.65rem" }}>Jours restants</th>
                  <th style={{ padding: "0.65rem" }}>Dossier lié</th>
                </tr>
              </thead>
              <tbody>
                {passportAlerts.map((a) => (
                  <tr key={a.client_id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "0.65rem" }}><strong>{a.client_name}</strong></td>
                    <td style={{ padding: "0.65rem" }}>{a.passport_number ?? "Non renseigné"}</td>
                    <td style={{ padding: "0.65rem" }}>{a.passport_expiry ?? "Manquante"}</td>
                    <td style={{ padding: "0.65rem" }}>
                      <span style={{ padding: "0.2rem 0.55rem", borderRadius: 999, fontSize: "0.76rem", fontWeight: 600, background: a.severity === "EXPIRED" ? "#fee2e2" : "#fef3c7", color: a.severity === "EXPIRED" ? "#b91c1c" : "#b45309" }}>
                        {a.days_remaining !== null ? `${a.days_remaining} j` : a.severity}
                      </span>
                    </td>
                    <td style={{ padding: "0.65rem" }}>
                      {a.linked_visa_id ? (
                        <Link to={`/visa-applications/${a.linked_visa_id}`} style={{ color: "#1d4ed8", fontWeight: 600, textDecoration: "none" }}>
                          {a.linked_visa_reference} ({a.destination_country})
                        </Link>
                      ) : (
                        <span style={{ color: "#94a3b8" }}>Aucun dossier actif</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2 : Contrôle de complétude avant dépôt */}
      <div style={{ display: "grid", gap: "0.8rem" }}>
        <h2 style={{ margin: 0, fontSize: "1.05rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
          <FileWarning size={18} color="#1d4ed8" /> Contrôle de complétude avant dépôt consulaire ({visibleChecks.length})
        </h2>

        {visibleChecks.map((check) => (
          <div key={check.visa_id} style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "1rem", display: "grid", gap: "0.55rem" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
              <div>
                <Link to={`/visa-applications/${check.visa_id}`} style={{ fontWeight: 700, color: "#0f172a", textDecoration: "none" }}>
                  {check.reference_number}
                </Link>
                <span style={{ color: "#475569", marginLeft: "0.5rem", fontSize: "0.9rem" }}>
                  • {check.client_name} • {check.destination_country} ({check.visa_type})
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span style={{
                  padding: "0.2rem 0.6rem",
                  borderRadius: 999,
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  background: check.readiness_status === "READY_FOR_SUBMISSION" ? "#dcfce7" : "#fef3c7",
                  color: check.readiness_status === "READY_FOR_SUBMISSION" ? "#15803d" : "#b45309",
                }}>
                  {check.readiness_status}
                </span>

                <button
                  type="button"
                  onClick={() => logCheckMutation.mutate(check)}
                  style={{ padding: "0.35rem 0.65rem", borderRadius: 6, border: "1px solid #cbd5e1", background: "#f8fafc", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}
                >
                  Tracer contrôle
                </button>
              </div>
            </div>

            <div style={{ fontSize: "0.85rem", color: "#334155", display: "flex", flexWrap: "wrap", gap: "1rem" }}>
              <span>
                Pièces obligatoires vérifiées : <strong>{check.mandatory_verified} / {check.mandatory_total}</strong>
              </span>
              <span>
                MRZ : <strong>{check.mrz_verified ? "Vérifiée" : "À vérifier"}</strong>
              </span>
              <span>
                Validité passeport (&gt;= 180 j) : <strong>{check.passport_valid_6_months ? "OK" : "Alerte"}</strong>
              </span>
            </div>

            {check.blocking_reasons.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: "1.2rem", color: "#b91c1c", fontSize: "0.84rem" }}>
                {check.blocking_reasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            ) : (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", color: "#15803d", fontSize: "0.84rem", fontWeight: 600 }}>
                <CheckCircle2 size={15} /> Dossier complet et conforme pour le dépôt consulaire.
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}