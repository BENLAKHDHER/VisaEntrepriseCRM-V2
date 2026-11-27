import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, CheckCircle2, Sparkles } from "lucide-react";
import { appointmentsApi, type AppointmentStatus } from "../features/appointments/api/appointmentsApi";
import { visasApi, type VisaApplicationItem } from "../features/visas/api/visasApi";
import { queryKeys } from "../shared/query/queryKeys";
import { asArray } from "../shared/utils/safeArray";

type AppointmentRow = Awaited<ReturnType<typeof appointmentsApi.list>> extends Array<infer T> ? T : Record<string, any>;

export function AppointmentsPage() {
  const queryClient = useQueryClient();
  const [visaId, setVisaId] = useState("");
  const [provider, setProvider] = useState("TLScontact");
  const [centerCity, setCenterCity] = useState("Tunis");
  const [appointmentAt, setAppointmentAt] = useState("");
  const [bookingRef, setBookingRef] = useState("");
  const [alertsOnly, setAlertsOnly] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: rawAppointments, isLoading, error } = useQuery({
    queryKey: ["appointments", { alertsOnly }],
    queryFn: () => appointmentsApi.list({ alerts_only: alertsOnly }),
  });

  const { data: visasData } = useQuery({
    queryKey: queryKeys.visas.list({ page: 1, page_size: 100 }),
    queryFn: () => visasApi.list({ page: 1, page_size: 100 }),
  });

  const appointments = asArray<AppointmentRow>(rawAppointments);
  const visaItems = asArray<VisaApplicationItem>(visasData?.items);

  const createMutation = useMutation({
    mutationFn: appointmentsApi.create,
    onSuccess: async () => {
      setVisaId("");
      setBookingRef("");
      setFeedback(null);
      await queryClient.invalidateQueries({ queryKey: ["appointments"] });
    },
    onError: (err) => setFeedback((err as Error).message),
  });

  const seedAlertMutation = useMutation({
    mutationFn: async () => {
      const targetVisa = visaItems[0];
      if (!targetVisa) {
        throw new Error("Créez d'abord au moins un dossier visa dans Pipeline Visa.");
      }
      return appointmentsApi.create({
        visa_application_id: targetVisa.id,
        provider: "TLScontact",
        center_city: "Tunis",
        appointment_at: null,
        booking_reference: null,
        status: "WAITING_SLOT",
        alert_active: true,
        notes: "Veille créneau biométrique activée",
      });
    },
    onSuccess: async () => {
      setFeedback(null);
      await queryClient.invalidateQueries({ queryKey: ["appointments"] });
    },
    onError: (err) => setFeedback((err as Error).message),
  });

  const updateMutation = useMutation({
    mutationFn: (vars: { id: string; status?: AppointmentStatus; alert_active?: boolean }) =>
      appointmentsApi.update(vars.id, { status: vars.status, alert_active: vars.alert_active }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["appointments"] }),
    onError: (err) => setFeedback((err as Error).message),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      visa_application_id: visaId,
      provider,
      center_city: centerCity,
      appointment_at: appointmentAt ? new Date(appointmentAt).toISOString() : null,
      booking_reference: bookingRef.trim() || null,
      status: appointmentAt ? "BOOKED" : "WAITING_SLOT",
      alert_active: !appointmentAt,
    });
  };

  return (
    <section style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.4rem" }}>Rendez-vous Consulaires & Veille Créneaux</h1>
          <p style={{ margin: "0.2rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
            {appointments.length} rendez-vous / alerte(s) • TLScontact, VFS Global, Almaviva & Consulats.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
          <button
            type="button"
            disabled={seedAlertMutation.isPending}
            onClick={() => seedAlertMutation.mutate()}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.45rem 0.75rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}
          >
            <Sparkles size={15} color="#1d4ed8" />
            {seedAlertMutation.isPending ? "Ajout..." : "Ajouter une veille créneau exemple"}
          </button>

          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem", background: "#fff", padding: "0.45rem 0.75rem", borderRadius: 8, border: "1px solid #cbd5e1" }}>
            <input type="checkbox" checked={alertsOnly} onChange={(e) => setAlertsOnly(e.target.checked)} />
            Alertes créneaux actives uniquement
          </label>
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

      <form onSubmit={handleCreate} style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "1rem", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "0.75rem", alignItems: "end" }}>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Dossier Visa *
          <select required value={visaId} onChange={(e) => setVisaId(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }}>
            <option value="">-- Sélectionner --</option>
            {visaItems.map((v) => (
              <option key={v.id} value={v.id}>
                {v.reference_number} — {v.client?.last_name ?? ""} {v.client?.first_name ?? ""}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Prestataire / Consulat
          <select value={provider} onChange={(e) => setProvider(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }}>
            <option value="TLScontact">TLScontact</option>
            <option value="VFS Global">VFS Global</option>
            <option value="Almaviva">Almaviva</option>
            <option value="BLS International">BLS International</option>
            <option value="Consulat / Ambassade">Consulat / Ambassade</option>
          </select>
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Centre / Ville
          <input required value={centerCity} onChange={(e) => setCenterCity(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Date & Heure (vide = veille créneau)
          <input type="datetime-local" value={appointmentAt} onChange={(e) => setAppointmentAt(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <button type="submit" disabled={createMutation.isPending} style={{ padding: "0.55rem 0.9rem", borderRadius: 8, border: "none", background: "#1d4ed8", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
          Enregistrer RDV / Alerte
        </button>
      </form>

      {isLoading && <p>Chargement des rendez-vous...</p>}

      <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
              <th style={{ padding: "0.75rem" }}>Dossier & Demandeur</th>
              <th style={{ padding: "0.75rem" }}>Centre</th>
              <th style={{ padding: "0.75rem" }}>Créneau</th>
              <th style={{ padding: "0.75rem" }}>Statut</th>
              <th style={{ padding: "0.75rem", textAlign: "right" }}>Veille & Actions</th>
            </tr>
          </thead>
          <tbody>
            {appointments.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: "1.5rem", textAlign: "center", color: "#64748b" }}>
                  Aucun rendez-vous ou alerte enregistrée. Utilisez le formulaire ou cliquez sur <strong>« Ajouter une veille créneau exemple »</strong>.
                </td>
              </tr>
            ) : (
              appointments.map((appt) => (
                <tr key={appt.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "0.75rem" }}>
                    <strong>{appt.visa_reference}</strong> — {appt.client_full_name}
                  </td>
                  <td style={{ padding: "0.75rem" }}>{appt.provider} ({appt.center_city})</td>
                  <td style={{ padding: "0.75rem" }}>
                    {appt.appointment_at ? new Date(appt.appointment_at).toLocaleString("fr-FR") : "En attente de créneau"}
                  </td>
                  <td style={{ padding: "0.75rem" }}>
                    <span style={{ padding: "0.2rem 0.55rem", borderRadius: 999, fontSize: "0.78rem", fontWeight: 600, background: appt.status === "BOOKED" ? "#dcfce7" : "#fef3c7", color: appt.status === "BOOKED" ? "#15803d" : "#b45309" }}>
                      {appt.status}
                    </span>
                  </td>
                  <td style={{ padding: "0.75rem", textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: "0.4rem" }}>
                      <button
                        type="button"
                        title={appt.alert_active ? "Désactiver l'alerte créneau" : "Activer l'alerte créneau"}
                        onClick={() => updateMutation.mutate({ id: appt.id, alert_active: !appt.alert_active })}
                        style={{ padding: "0.35rem 0.55rem", borderRadius: 6, border: "1px solid #cbd5e1", background: appt.alert_active ? "#eff6ff" : "#fff", color: appt.alert_active ? "#1d4ed8" : "#64748b", cursor: "pointer" }}
                      >
                        {appt.alert_active ? <Bell size={14} /> : <BellOff size={14} />}
                      </button>
                      {appt.status !== "COMPLETED" && (
                        <button
                          type="button"
                          title="Marquer comme effectué"
                          onClick={() => updateMutation.mutate({ id: appt.id, status: "COMPLETED", alert_active: false })}
                          style={{ padding: "0.35rem 0.55rem", borderRadius: 6, border: "1px solid #bbf7d0", background: "#dcfce7", color: "#15803d", cursor: "pointer" }}
                        >
                          <CheckCircle2 size={14} />
                        </button>
                      )}
                    </div>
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