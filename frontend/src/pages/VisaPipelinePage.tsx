import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FolderPlus, Search, Trash2 } from "lucide-react";
import { visasApi, type VisaApplicationItem, type VisaStage } from "../features/visas/api/visasApi";
import { CreateVisaModal } from "../features/visas/components/CreateVisaModal";
import { Can } from "../shared/auth/Can";
import { queryKeys } from "../shared/query/queryKeys";
import { ApiError } from "../shared/api/client";

const STAGES: VisaStage[] = [
  "DRAFT",
  "DOCUMENTS_PENDING",
  "UNDER_REVIEW",
  "READY_FOR_SUBMISSION",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
];

export function VisaPipelinePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const newForClient = searchParams.get("newForClient") ?? "";
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(Boolean(newForClient));
  const [formError, setFormError] = useState<string | null>(null);

  const filters = { q: search, stage: stageFilter, page, page_size: 15 };

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.visas.list(filters),
    queryFn: () => visasApi.list(filters),
  });

  const createMutation = useMutation({
    mutationFn: visasApi.create,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.visas.all });
      setModalOpen(false);
      setFormError(null);
      if (newForClient) setSearchParams({});
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : "Erreur de création."),
  });

  const deleteMutation = useMutation({
    mutationFn: visasApi.remove,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.visas.all }),
  });

  const handleDelete = (visa: VisaApplicationItem) => {
    if (window.confirm(`Supprimer définitivement le dossier ${visa.reference_number} ?`)) {
      deleteMutation.mutate(visa.id);
    }
  };

  return (
    <section style={{ display: "grid", gap: "1rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.4rem" }}>Pipeline des Dossiers Visa</h1>
          <p style={{ margin: "0.2rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
            {data ? `${data.total} dossier(s) en portefeuille` : "Suivi opérationnel des demandes"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => { setFormError(null); setModalOpen(true); }}
          style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", padding: "0.6rem 1rem", borderRadius: 8, border: "none", background: "#1d4ed8", color: "#fff", fontWeight: 600, cursor: "pointer" }}
        >
          <FolderPlus size={17} />
          Nouveau dossier visa
        </button>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
        <div style={{ position: "relative", flex: "1 1 280px", maxWidth: 400 }}>
          <Search size={16} color="#94a3b8" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }} />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Référence, client, passeport, destination..."
            style={{ width: "100%", padding: "0.55rem 0.75rem 0.55rem 2.2rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff" }}
          />
        </div>

        <select
          value={stageFilter}
          onChange={(e) => { setStageFilter(e.target.value); setPage(1); }}
          style={{ padding: "0.55rem 0.75rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff" }}
        >
          <option value="">Toutes les étapes</option>
          {STAGES.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
      </div>

      {isLoading && <p>Chargement du pipeline...</p>}
      {error && <p style={{ color: "#b91c1c" }}>Erreur : {(error as Error).message}</p>}

      {data && (
        <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
            <thead>
              <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                <th style={{ padding: "0.75rem" }}>Référence</th>
                <th style={{ padding: "0.75rem" }}>Demandeur</th>
                <th style={{ padding: "0.75rem" }}>Destination</th>
                <th style={{ padding: "0.75rem" }}>Catégorie</th>
                <th style={{ padding: "0.75rem" }}>Étape</th>
                <th style={{ padding: "0.75rem", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: "1.5rem", textAlign: "center", color: "#64748b" }}>
                    Aucun dossier visa trouvé.
                  </td>
                </tr>
              ) : (
                data.items.map((visa) => (
                  <tr key={visa.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "0.75rem", fontFamily: "monospace", fontWeight: 600 }}>
                      <Link to={`/visa-applications/${visa.id}`} style={{ color: "#1d4ed8", textDecoration: "none" }}>
                        {visa.reference_number}
                      </Link>
                    </td>
                    <td style={{ padding: "0.75rem" }}>
                      {visa.client.last_name} {visa.client.first_name}
                    </td>
                    <td style={{ padding: "0.75rem" }}>{visa.destination_country}</td>
                    <td style={{ padding: "0.75rem", color: "#334155" }}>{visa.visa_type}</td>
                    <td style={{ padding: "0.75rem" }}>
                      <span style={{ padding: "0.2rem 0.55rem", borderRadius: 999, fontSize: "0.78rem", fontWeight: 600, background: "#eff6ff", color: "#1e40af" }}>
                        {visa.stage}
                      </span>
                    </td>
                    <td style={{ padding: "0.75rem", textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: "0.4rem" }}>
                        <Link
                          to={`/visa-applications/${visa.id}`}
                          aria-label="Ouvrir le dossier"
                          title="Ouvrir le dossier"
                          style={{ padding: "0.35rem 0.5rem", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", color: "#0f172a", display: "inline-flex" }}
                        >
                          <Eye size={14} />
                        </Link>
                        <Can permission="visa:delete">
                          <button
                            type="button"
                            aria-label="Supprimer le dossier"
                            title="Supprimer le dossier"
                            onClick={() => handleDelete(visa)}
                            style={{ padding: "0.35rem 0.5rem", borderRadius: 6, border: "1px solid #fecaca", background: "#fef2f2", color: "#b91c1c", cursor: "pointer", display: "inline-flex" }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </Can>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <CreateVisaModal
          preselectedClientId={newForClient}
          isSubmitting={createMutation.isPending}
          errorMessage={formError}
          onClose={() => { setModalOpen(false); if (newForClient) setSearchParams({}); }}
          onSubmit={async (payload) => { await createMutation.mutateAsync(payload); }}
        />
      )}
    </section>
  );
}