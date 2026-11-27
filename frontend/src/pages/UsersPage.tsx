import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ShieldAlert, UserCheck, UserPlus, UserX } from "lucide-react";
import { apiRequest } from "../shared/api/client";
import { asArray } from "../shared/utils/safeArray";

interface UserAccountItem {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  roles: string[];
  created_at: string;
}

interface CreateUserPayload {
  full_name: string;
  email: string;
  password: string;
  role_name: string;
  is_active: boolean;
}

const AVAILABLE_ROLES = [
  { value: "AGENT", label: "Agent d'instruction (AGENT)" },
  { value: "MANAGER", label: "Responsable d'agence (MANAGER)" },
  { value: "SUPERVISOR", label: "Superviseur (SUPERVISOR)" },
  { value: "ADMIN", label: "Administrateur (ADMIN)" },
  { value: "SUPER_ADMIN", label: "Super Administrateur (SUPER_ADMIN)" },
];

export function UsersPage() {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleName, setRoleName] = useState("AGENT");
  const [isActive, setIsActive] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: rawUsers, isLoading, error } = useQuery({
    queryKey: ["users-accounts"],
    queryFn: () => apiRequest<unknown>("/users"),
  });

  const users = asArray<UserAccountItem>(rawUsers);

  const createMutation = useMutation({
    mutationFn: (payload: CreateUserPayload) =>
      apiRequest<UserAccountItem>("/users", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async (created) => {
      setFullName("");
      setEmail("");
      setPassword("");
      setRoleName("AGENT");
      setIsActive(true);
      setErrorMsg(null);
      setFeedback(`Compte créé avec succès pour ${created.full_name} (${created.email}).`);
      await queryClient.invalidateQueries({ queryKey: ["users-accounts"] });
      await queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
    },
    onError: (err) => {
      setFeedback(null);
      setErrorMsg((err as Error).message);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (userId: string) =>
      apiRequest<UserAccountItem>(`/users/${userId}/toggle-active`, {
        method: "PATCH",
      }),
    onSuccess: async (updated) => {
      setErrorMsg(null);
      setFeedback(
        `Compte ${updated.email} ${updated.is_active ? "activé" : "désactivé"}.`
      );
      await queryClient.invalidateQueries({ queryKey: ["users-accounts"] });
    },
    onError: (err) => {
      setFeedback(null);
      setErrorMsg((err as Error).message);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    createMutation.mutate({
      full_name: fullName.trim(),
      email: email.trim(),
      password,
      role_name: roleName,
      is_active: isActive,
    });
  };

  const inputStyle = {
    width: "100%",
    padding: "0.52rem 0.7rem",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: "0.88rem",
  };

  return (
    <section style={{ display: "grid", gap: "1.25rem" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "1.4rem" }}>Comptes Utilisateurs & Accès</h1>
        <p style={{ margin: "0.2rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
          Création des accès collaborateurs et gestion des statuts de compte
        </p>
      </div>

      {feedback && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", padding: "0.7rem 0.95rem", borderRadius: 8, background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", fontSize: "0.86rem" }}>
          <CheckCircle2 size={16} /> {feedback}
        </div>
      )}

      {(errorMsg || error) && (
        <div role="alert" style={{ display: "flex", alignItems: "center", gap: "0.45rem", padding: "0.7rem 0.95rem", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: "0.86rem" }}>
          <ShieldAlert size={16} /> {errorMsg || (error as Error)?.message}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        style={{
          background: "#fff",
          borderRadius: 12,
          border: "1px solid #e2e8f0",
          padding: "1.15rem",
          display: "grid",
          gap: "0.9rem",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Créer un nouveau compte utilisateur</h2>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "0.75rem" }}>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem", fontWeight: 500 }}>
            Nom complet *
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex. Karim Mansouri"
              style={inputStyle}
            />
          </label>

          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem", fontWeight: 500 }}>
            Adresse email professionnelle *
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="karim.mansouri@visacrm.tn"
              style={inputStyle}
            />
          </label>

          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem", fontWeight: 500 }}>
            Mot de passe initial (8 car. min) *
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={inputStyle}
            />
          </label>

          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem", fontWeight: 500 }}>
            Rôle *
            <select
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              style={inputStyle}
            >
              {AVAILABLE_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem" }}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Compte actif immédiatement après création
          </label>

          <button
            type="submit"
            disabled={createMutation.isPending}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.55rem 1rem",
              borderRadius: 8,
              border: "none",
              background: "#1d4ed8",
              color: "#fff",
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: "pointer",
            }}
          >
            <UserPlus size={16} />
            {createMutation.isPending ? "Création..." : "Créer le compte"}
          </button>
        </div>
      </form>

      {isLoading ? (
        <p>Chargement des utilisateurs...</p>
      ) : (
        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
            <thead>
              <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                <th style={{ padding: "0.7rem 0.9rem" }}>Utilisateur</th>
                <th style={{ padding: "0.7rem 0.9rem" }}>Email</th>
                <th style={{ padding: "0.7rem 0.9rem" }}>Rôles</th>
                <th style={{ padding: "0.7rem 0.9rem" }}>Statut</th>
                <th style={{ padding: "0.7rem 0.9rem", textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "0.7rem 0.9rem" }}><strong>{u.full_name}</strong></td>
                  <td style={{ padding: "0.7rem 0.9rem", fontFamily: "ui-monospace, monospace", fontSize: "0.82rem" }}>{u.email}</td>
                  <td style={{ padding: "0.7rem 0.9rem" }}>{u.roles.join(", ") || "—"}</td>
                  <td style={{ padding: "0.7rem 0.9rem" }}>
                    <span
                      style={{
                        padding: "0.18rem 0.55rem",
                        borderRadius: 999,
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        background: u.is_active ? "#dcfce7" : "#fee2e2",
                        color: u.is_active ? "#15803d" : "#b91c1c",
                      }}
                    >
                      {u.is_active ? "ACTIF" : "INACTIF"}
                    </span>
                  </td>
                  <td style={{ padding: "0.7rem 0.9rem", textAlign: "right" }}>
                    <button
                      type="button"
                      disabled={toggleMutation.isPending}
                      onClick={() => toggleMutation.mutate(u.id)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.3rem",
                        padding: "0.35rem 0.65rem",
                        borderRadius: 6,
                        border: "1px solid #cbd5e1",
                        background: "transparent",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {u.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                      {u.is_active ? "Désactiver" : "Activer"}
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: "1.2rem", textAlign: "center", color: "#64748b" }}>
                    Aucun compte utilisateur listé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}