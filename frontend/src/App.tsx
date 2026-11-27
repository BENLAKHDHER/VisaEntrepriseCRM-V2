import { LanguageProvider } from "./shared/i18n/LanguageContext";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ErrorBoundary } from "./shared/ui/ErrorBoundary";
import { useQuery } from "@tanstack/react-query";
import { AuthProvider } from "./shared/auth/AuthContext";
import { ThemeProvider, useTheme } from "./shared/theme/ThemeContext";
import { AppLayout } from "./shared/layout/AppLayout";
import { ProtectedRoute } from "./features/auth/components/ProtectedRoute";
import { billingApi } from "./features/billing/api/billingApi";
import { apiRequest } from "./shared/api/client";
import { asArray } from "./shared/utils/safeArray";
import { LoginPage } from "./pages/LoginPage";
import { ClientsPage } from "./pages/ClientsPage";
import { VisaPipelinePage } from "./pages/VisaPipelinePage";
import { VisaDetailPage } from "./pages/VisaDetailPage.tsx";
import { GroupsPage } from "./pages/GroupsPage";
import { AppointmentsPage } from "./pages/AppointmentsPage";
import { BillingPage } from "./pages/BillingPage";
import { UsersPage } from "./pages/UsersPage";
import { AuditLogsPage } from "./pages/AuditLogsPage";
import { CompliancePage } from "./pages/CompliancePage";

interface ClientRow {
  id: string;
  first_name?: string;
  last_name?: string;
  passport_number?: string | null;
  passport_expiry?: string | null;
}

interface VisaRow {
  id: string;
  client_id?: string;
  reference_number?: string;
  destination_country?: string;
  visa_type?: string;
  stage?: string;
}

interface InvoiceRow {
  id: string;
  client_id?: string;
  visa_application_id?: string;
  total_amount_tnd?: number | string;
  paid_amount_tnd?: number | string;
  status?: string;
}

function WorkspaceHome() {
  const { isDark } = useTheme();

  const { data: summary } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => billingApi.getDashboardSummary(),
  });
  const { data: rawClients } = useQuery({
    queryKey: ["workspace-clients"],
    queryFn: () => apiRequest<unknown>("/clients"),
  });
  const { data: rawVisas } = useQuery({
    queryKey: ["workspace-visas"],
    queryFn: () => apiRequest<unknown>("/visa-applications"),
  });
  const { data: rawInvoices } = useQuery({
    queryKey: ["workspace-invoices"],
    queryFn: () => apiRequest<unknown>("/invoices"),
  });

  const clients = asArray<ClientRow>(rawClients);
  const visas = asArray<VisaRow>(rawVisas);
  const invoices = asArray<InvoiceRow>(rawInvoices).filter((inv) => inv.status !== "CANCELLED");

  const stageCounts = visas.reduce<Record<string, number>>((acc, v) => {
    const st = v.stage || "DRAFT";
    acc[st] = (acc[st] || 0) + 1;
    return acc;
  }, {});

  const cardBg = isDark ? "#1c1e22" : "#ffffff";
  const cardBorder = isDark ? "#2c2f36" : "#d2d2d2";
  const subText = isDark ? "#b8bbbe" : "#4f5255";
  const primaryText = isDark ? "#ffffff" : "#151515";

  return (
    <section style={{ display: "grid", gap: "1.35rem" }}>
      {/* 1. Indicateurs globaux Red Hat KPI Cards */}
      {summary && (
        <div style={{ display: "grid", gap: "0.7rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ width: 4, height: 16, background: "#ee0000", borderRadius: 1 }} />
            <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: primaryText }}>
              Paiements &amp; état global des dossiers
            </h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: "0.85rem" }}>
            <div style={{ background: cardBg, padding: "1rem 1.1rem", borderRadius: 4, border: `1px solid ${cardBorder}`, borderTop: "3px solid #ee0000" }}>
              <div style={{ fontSize: "0.78rem", color: subText, fontWeight: 600 }}>Clients actifs</div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, marginTop: "0.25rem", color: primaryText }}>{summary.total_clients}</div>
            </div>
            <div style={{ background: cardBg, padding: "1rem 1.1rem", borderRadius: 4, border: `1px solid ${cardBorder}`, borderTop: "3px solid #ee0000" }}>
              <div style={{ fontSize: "0.78rem", color: subText, fontWeight: 600 }}>Dossiers visa</div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, marginTop: "0.25rem", color: primaryText }}>{summary.total_visas}</div>
            </div>
            <div style={{ background: cardBg, padding: "1rem 1.1rem", borderRadius: 4, border: `1px solid ${cardBorder}`, borderTop: "3px solid #f0ab00" }}>
              <div style={{ fontSize: "0.78rem", color: subText, fontWeight: 600 }}>Alertes créneaux</div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, marginTop: "0.25rem", color: "#f0ab00" }}>{summary.active_slot_alerts}</div>
            </div>
            <div style={{ background: cardBg, padding: "1rem 1.1rem", borderRadius: 4, border: `1px solid ${cardBorder}`, borderTop: "3px solid #8a8d90" }}>
              <div style={{ fontSize: "0.78rem", color: subText, fontWeight: 600 }}>Facturé (TND)</div>
              <div style={{ fontSize: "1.35rem", fontWeight: 700, marginTop: "0.25rem", color: primaryText }}>{Number(summary.billed_tnd).toFixed(3)}</div>
            </div>
            <div style={{ background: cardBg, padding: "1rem 1.1rem", borderRadius: 4, border: `1px solid ${cardBorder}`, borderTop: "3px solid #3e8635" }}>
              <div style={{ fontSize: "0.78rem", color: subText, fontWeight: 600 }}>Encaissé (TND)</div>
              <div style={{ fontSize: "1.35rem", fontWeight: 700, marginTop: "0.25rem", color: "#5ba352" }}>{Number(summary.collected_tnd).toFixed(3)}</div>
            </div>
            <div style={{ background: cardBg, padding: "1rem 1.1rem", borderRadius: 4, border: `1px solid ${cardBorder}`, borderTop: "3px solid #c9190b" }}>
              <div style={{ fontSize: "0.78rem", color: subText, fontWeight: 600 }}>Reste dû (TND)</div>
              <div style={{ fontSize: "1.35rem", fontWeight: 700, marginTop: "0.25rem", color: "#ee0000" }}>{Number(summary.balance_due_tnd).toFixed(3)}</div>
            </div>
          </div>

          {Object.keys(stageCounts).length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))", gap: "0.75rem" }}>
              {Object.entries(stageCounts).map(([stageName, count]) => (
                <div key={stageName} style={{ background: cardBg, padding: "0.85rem 1rem", borderRadius: 4, border: `1px solid ${cardBorder}` }}>
                  <div style={{ fontSize: "0.74rem", color: subText, fontWeight: 600, letterSpacing: "0.03em" }}>ÉTAPE {stageName}</div>
                  <div style={{ fontSize: "1.3rem", fontWeight: 700, marginTop: "0.2rem", color: primaryText }}>{count}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Clients individuels */}
      <div style={{ display: "grid", gap: "0.7rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span style={{ width: 4, height: 16, background: "#ee0000", borderRadius: 1 }} />
          <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: primaryText }}>
            Clients individuels ({clients.length})
          </h2>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", gap: "0.85rem" }}>
          {clients.map((client) => {
            const clientVisas = visas.filter((v) => v.client_id === client.id);
            const mainVisa = clientVisas[0];
            const clientInvoices = invoices.filter(
              (inv) =>
                inv.client_id === client.id ||
                clientVisas.some((v) => v.id === inv.visa_application_id)
            );
            const billed = clientInvoices.reduce((acc, item) => acc + Number(item.total_amount_tnd || 0), 0);
            const paid = clientInvoices.reduce((acc, item) => acc + Number(item.paid_amount_tnd || 0), 0);
            const due = Math.max(0, billed - paid);
            const fullName = `${client.last_name || ""} ${client.first_name || ""}`.trim() || "Client";

            return (
              <div
                key={client.id}
                style={{
                  background: cardBg,
                  padding: "1rem 1.1rem",
                  borderRadius: 4,
                  border: `1px solid ${cardBorder}`,
                  borderLeft: "3px solid #ee0000",
                  display: "grid",
                  gap: "0.45rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                  <strong style={{ fontSize: "0.98rem", color: primaryText }}>{fullName}</strong>
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      padding: "0.18rem 0.55rem",
                      borderRadius: 4,
                      background: isDark ? "rgba(238, 0, 0, 0.16)" : "#fef2f2",
                      color: isDark ? "#fca5a5" : "#a30000",
                      border: `1px solid ${isDark ? "rgba(238, 0, 0, 0.35)" : "#fecaca"}`,
                    }}
                  >
                    {mainVisa?.stage || "SANS DOSSIER"}
                  </span>
                </div>
                <div style={{ fontSize: "0.8rem", color: subText }}>
                  Passeport : <strong style={{ color: primaryText }}>{client.passport_number || "—"}</strong>
                  {mainVisa?.destination_country ? ` • ${mainVisa.destination_country}` : ""}
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "0.4rem",
                    marginTop: "0.35rem",
                    paddingTop: "0.55rem",
                    borderTop: `1px solid ${cardBorder}`,
                    fontSize: "0.78rem",
                  }}
                >
                  <div>
                    <div style={{ color: subText }}>Facturé</div>
                    <div style={{ fontWeight: 700, color: primaryText }}>{billed.toFixed(3)}</div>
                  </div>
                  <div>
                    <div style={{ color: subText }}>Encaissé</div>
                    <div style={{ fontWeight: 700, color: "#5ba352" }}>{paid.toFixed(3)}</div>
                  </div>
                  <div>
                    <div style={{ color: subText }}>Reste dû</div>
                    <div style={{ fontWeight: 700, color: due > 0 ? "#ee0000" : subText }}>{due.toFixed(3)}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<WorkspaceHome />} />
                  <Route path="/clients" element={<ClientsPage />} />
                  <Route path="/visa-applications" element={<VisaPipelinePage />} />
                  <Route path="/visa-applications/:visaId" element={<VisaDetailPage />} />
                  <Route path="/groups" element={<GroupsPage />} />
                  <Route path="/appointments" element={<AppointmentsPage />} />
                  <Route path="/billing" element={<BillingPage />} />
                  <Route path="/users" element={<UsersPage />} />
                  <Route path="/audit-logs" element={<AuditLogsPage />} />
                  <Route path="/compliance" element={<CompliancePage />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
    </ErrorBoundary>
  );
}

export default App;