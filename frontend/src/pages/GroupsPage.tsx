import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles, Trash2, UserPlus, UsersRound, X } from "lucide-react";
import { groupsApi } from "../features/groups/api/groupsApi";
import { clientsApi, type ClientItem } from "../features/clients/api/clientsApi";
import { queryKeys } from "../shared/query/queryKeys";
import { asArray } from "../shared/utils/safeArray";

type GroupRow = Awaited<ReturnType<typeof groupsApi.list>> extends Array<infer T> ? T : Record<string, any>;
type GroupMemberRow = {
  id: string;
  member_role: string;
  client?: { first_name?: string; last_name?: string };
};

export function GroupsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [groupType, setGroupType] = useState<"FAMILY" | "CORPORATE" | "TOURISM_GROUP">("FAMILY");
  const [destination, setDestination] = useState("France (Schengen)");
  const [leadClientId, setLeadClientId] = useState("");
  const [selectedClientByGroup, setSelectedClientByGroup] = useState<Record<string, string>>({});
  const [selectedRoleByGroup, setSelectedRoleByGroup] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: rawGroups, isLoading, error } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsApi.list(),
  });

  const { data: clientsData } = useQuery({
    queryKey: queryKeys.clients.list({ page: 1, page_size: 100 }),
    queryFn: () => clientsApi.list({ page: 1, page_size: 100 }),
  });

  const groups = asArray<GroupRow>(rawGroups);
  const clientItems = asArray<ClientItem>(clientsData?.items);

  const createGroupMutation = useMutation({
    mutationFn: groupsApi.create,
    onSuccess: async () => {
      setName("");
      setFeedback(null);
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (err) => setFeedback((err as Error).message),
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (groupId: string) => groupsApi.remove(groupId),
    onSuccess: async () => {
      setFeedback(null);
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
    },
    onError: (err) => setFeedback((err as Error).message),
  });

  const seedSamplesMutation = useMutation({
    mutationFn: async () => {
      const firstClient = clientItems[0];
      const secondClient = clientItems[1];
      const created = await groupsApi.create({
        name: firstClient ? `Famille ${firstClient.last_name}` : "Famille Bayouli",
        group_type: "FAMILY",
        destination_country: "France (Schengen)",
        lead_client_id: firstClient?.id ?? null,
        notes: "Dossier familial coordonné",
      });
      if (secondClient && secondClient.id !== firstClient?.id) {
        await groupsApi.addMember(created.id, { client_id: secondClient.id, member_role: "SPOUSE" });
      }
      return created;
    },
    onSuccess: async () => {
      setFeedback(null);
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (err) => setFeedback((err as Error).message),
  });

  const addMemberMutation = useMutation({
    mutationFn: (vars: { groupId: string; clientId: string; role: string }) =>
      groupsApi.addMember(vars.groupId, { client_id: vars.clientId, member_role: vars.role }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["groups"] }),
    onError: (err) => setFeedback((err as Error).message),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (vars: { groupId: string; memberId: string }) =>
      groupsApi.removeMember(vars.groupId, vars.memberId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["groups"] }),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createGroupMutation.mutate({
      name,
      group_type: groupType,
      destination_country: destination,
      lead_client_id: leadClientId || null,
    });
  };

  return (
    <section style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.4rem" }}>Groupes, Familles & Délégations</h1>
          <p style={{ margin: "0.2rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
            {groups.length} groupe(s) enregistré(s) • Regroupez les membres d'une même famille ou entreprise.
          </p>
        </div>

        <button
          type="button"
          disabled={seedSamplesMutation.isPending}
          onClick={() => seedSamplesMutation.mutate()}
          style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.5rem 0.85rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}
        >
          <Sparkles size={15} color="#1d4ed8" />
          {seedSamplesMutation.isPending ? "Création..." : "Créer un groupe exemple"}
        </button>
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

      <form onSubmit={handleCreate} style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "1rem", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem", alignItems: "end" }}>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Nom du groupe / famille *
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Famille Bayouli" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Type
          <select value={groupType} onChange={(e) => setGroupType(e.target.value as "FAMILY" | "CORPORATE" | "TOURISM_GROUP")} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }}>
            <option value="FAMILY">Famille</option>
            <option value="CORPORATE">Entreprise</option>
            <option value="TOURISM_GROUP">Groupe Touristique</option>
          </select>
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Destination *
          <input required value={destination} onChange={(e) => setDestination(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>
        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Référent principal
          <select value={leadClientId} onChange={(e) => setLeadClientId(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }}>
            <option value="">-- Optionnel --</option>
            {clientItems.map((c) => (
              <option key={c.id} value={c.id}>{c.last_name} {c.first_name}</option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={createGroupMutation.isPending} style={{ padding: "0.55rem 0.9rem", borderRadius: 8, border: "none", background: "#1d4ed8", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
          Créer le groupe
        </button>
      </form>

      {isLoading && <p>Chargement des groupes...</p>}

      {!isLoading && groups.length === 0 && !error && (
        <div style={{ background: "#fff", borderRadius: 10, border: "1px dashed #cbd5e1", padding: "1.5rem", textAlign: "center", color: "#64748b" }}>
          Aucun groupe enregistré pour le moment. Utilisez le formulaire ci-dessus ou cliquez sur <strong>« Créer un groupe exemple »</strong>.
        </div>
      )}

      <div style={{ display: "grid", gap: "0.9rem" }}>
        {groups.map((g) => {
          const members = asArray<GroupMemberRow>(g.members);
          return (
            <div key={g.id} style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "1rem" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.65rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <UsersRound size={18} color="#1d4ed8" />
                  <strong>{g.name}</strong>
                  <span style={{ fontSize: "0.75rem", padding: "0.15rem 0.5rem", borderRadius: 999, background: "#eff6ff", color: "#1d4ed8" }}>{g.group_type}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                  <span style={{ fontSize: "0.85rem", color: "#475569" }}>{g.destination_country} • {members.length} membre(s)</span>
                  <button
                    type="button"
                    disabled={deleteGroupMutation.isPending}
                    onClick={() => {
                      if (window.confirm(`Supprimer définitivement le groupe « ${g.name} » ?`)) {
                        deleteGroupMutation.mutate(g.id);
                      }
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.3rem",
                      padding: "0.35rem 0.65rem",
                      borderRadius: 6,
                      border: "1px solid #fca5a5",
                      background: "#fef2f2",
                      color: "#b91c1c",
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", marginBottom: "0.75rem" }}>
                {members.map((m) => (
                  <span key={m.id} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.3rem 0.6rem", borderRadius: 999, background: "#f1f5f9", fontSize: "0.82rem" }}>
                    <strong>{m.client?.last_name ?? ""} {m.client?.first_name ?? ""}</strong> ({m.member_role})
                    <button type="button" onClick={() => removeMemberMutation.mutate({ groupId: g.id, memberId: m.id })} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "inline-flex" }}>
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                <select
                  value={selectedClientByGroup[g.id] ?? ""}
                  onChange={(e) => setSelectedClientByGroup((prev) => ({ ...prev, [g.id]: e.target.value }))}
                  style={{ padding: "0.4rem 0.6rem", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
                >
                  <option value="">+ Ajouter un demandeur...</option>
                  {clientItems.map((c) => (
                    <option key={c.id} value={c.id}>{c.last_name} {c.first_name}</option>
                  ))}
                </select>
                <select
                  value={selectedRoleByGroup[g.id] ?? "MEMBER"}
                  onChange={(e) => setSelectedRoleByGroup((prev) => ({ ...prev, [g.id]: e.target.value }))}
                  style={{ padding: "0.4rem 0.6rem", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
                >
                  <option value="PRIMARY">Référent</option>
                  <option value="SPOUSE">Conjoint(e)</option>
                  <option value="CHILD">Enfant</option>
                  <option value="EMPLOYEE">Collaborateur</option>
                  <option value="MEMBER">Membre</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const cid = selectedClientByGroup[g.id];
                    if (cid) addMemberMutation.mutate({ groupId: g.id, clientId: cid, role: selectedRoleByGroup[g.id] ?? "MEMBER" });
                  }}
                  style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", padding: "0.4rem 0.7rem", borderRadius: 6, border: "1px solid #cbd5e1", background: "#f8fafc", cursor: "pointer", fontSize: "0.82rem" }}
                >
                  <UserPlus size={14} /> Associer
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}