import { Fragment, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Pencil, Save, Search, ShieldAlert, Trash2, UserPlus, X } from "lucide-react";
import { clientsApi, type ClientItem, type ClientPayload } from "../features/clients/api/clientsApi";
import { PassportMrzScanner } from "../features/visas/components/PassportMrzScanner";
import { parseTd3MrzLines } from "../features/visas/utils/mrzTd3Parser";
import { queryKeys } from "../shared/query/queryKeys";
import { asArray } from "../shared/utils/safeArray";

function getMissingClientFields(client: ClientItem): string[] {
  const missing: string[] = [];
  if (!client.phone && !client.email) missing.push("Contact");
  if (!client.national_id) missing.push("CIN");
  if (!client.passport_number) missing.push("Passeport");
  if (!client.passport_expiry) missing.push("Expiration");
  if (!client.nationality) missing.push("Nationalité");
  if (!client.date_of_birth) missing.push("Naissance");
  return missing;
}

export function ClientsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // État formulaire création
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [nationality, setNationality] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [passportNumber, setPassportNumber] = useState("");
  const [passportIssueDate, setPassportIssueDate] = useState("");
  const [passportExpiry, setPassportExpiry] = useState("");
  const [notes, setNotes] = useState("");

  const [mrzLine1, setMrzLine1] = useState("");
  const [mrzLine2, setMrzLine2] = useState("");
  const [mrzChecksumOk, setMrzChecksumOk] = useState<boolean | null>(null);
  const [mrzInfo, setMrzInfo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // État édition / complétion d'un demandeur existant
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editNationality, setEditNationality] = useState("");
  const [editDateOfBirth, setEditDateOfBirth] = useState("");
  const [editNationalId, setEditNationalId] = useState("");
  const [editPassportNumber, setEditPassportNumber] = useState("");
  const [editPassportIssueDate, setEditPassportIssueDate] = useState("");
  const [editPassportExpiry, setEditPassportExpiry] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editMrzInfo, setEditMrzInfo] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.clients.list({ q: search, page, page_size: 20 }),
    queryFn: () => clientsApi.list({ q: search, page, page_size: 20 }),
  });

  const clients = asArray<ClientItem>(data?.items);

  const resetForm = () => {
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setNationality("");
    setDateOfBirth("");
    setNationalId("");
    setPassportNumber("");
    setPassportIssueDate("");
    setPassportExpiry("");
    setNotes("");
    setMrzLine1("");
    setMrzLine2("");
    setMrzChecksumOk(null);
    setMrzInfo(null);
    setFormError(null);
  };

  const startEditing = (client: ClientItem) => {
    setEditingClientId(client.id);
    setEditFirstName(client.first_name ?? "");
    setEditLastName(client.last_name ?? "");
    setEditEmail(client.email ?? "");
    setEditPhone(client.phone ?? "");
    setEditNationality(client.nationality ?? "");
    setEditDateOfBirth(client.date_of_birth ?? "");
    setEditNationalId(client.national_id ?? "");
    setEditPassportNumber(client.passport_number ?? "");
    setEditPassportIssueDate(client.passport_issue_date ?? "");
    setEditPassportExpiry(client.passport_expiry ?? "");
    setEditNotes(client.notes ?? "");
    setEditMrzInfo(null);
    setEditError(null);
  };

  const cancelEditing = () => {
    setEditingClientId(null);
    setEditMrzInfo(null);
    setEditError(null);
  };

  const applyMrzToMissingFields = (rawL1: string, rawL2: string) => {
    try {
      const parsed = parseTd3MrzLines(rawL1, rawL2);
      setMrzChecksumOk(parsed.checksum_valid);
      setFormError(null);

      const filled: string[] = [];

      if (!lastName.trim() && parsed.last_name) {
        setLastName(parsed.last_name);
        filled.push("Nom");
      }
      if (!firstName.trim() && parsed.first_name) {
        setFirstName(parsed.first_name);
        filled.push("Prénom");
      }
      if (!nationalId.trim() && parsed.national_id) {
        setNationalId(parsed.national_id);
        filled.push("N° Identité Nationale");
      }
      if (!passportNumber.trim() && parsed.passport_number) {
        setPassportNumber(parsed.passport_number);
        filled.push("N° Passeport");
      }
      if (!nationality.trim() && parsed.nationality) {
        setNationality(parsed.nationality);
        filled.push("Nationalité");
      }
      if (!dateOfBirth.trim() && parsed.date_of_birth) {
        setDateOfBirth(parsed.date_of_birth);
        filled.push("Date de naissance");
      }
      if (!passportExpiry.trim() && parsed.passport_expiry) {
        setPassportExpiry(parsed.passport_expiry);
        filled.push("Expiration passeport");
      }

      const checksumLabel = parsed.checksum_valid
        ? "Sommes de contrôle ICAO 9303 valides"
        : "Attention : somme de contrôle MRZ non conforme, vérifiez la lecture OCR";

      const cinNote = !parsed.national_id && !nationalId.trim()
        ? " (N° identité national absent aux positions 29-36 : saisissez-le si nécessaire)"
        : "";

      if (filled.length > 0) {
        setMrzInfo(`${checksumLabel} • Champs manquants complétés : ${filled.join(", ")}.${cinNote}`);
      } else {
        setMrzInfo(`${checksumLabel} • Aucun champ vide complété${cinNote}.`);
      }
    } catch (err) {
      setMrzChecksumOk(false);
      setMrzInfo(null);
      setFormError((err as Error).message);
    }
  };

  const applyMrzToEditMissingFields = (rawL1: string, rawL2: string) => {
    try {
      const parsed = parseTd3MrzLines(rawL1, rawL2);
      setEditError(null);

      const filled: string[] = [];
      if (!editLastName.trim() && parsed.last_name) {
        setEditLastName(parsed.last_name);
        filled.push("Nom");
      }
      if (!editFirstName.trim() && parsed.first_name) {
        setEditFirstName(parsed.first_name);
        filled.push("Prénom");
      }
      if (!editNationalId.trim() && parsed.national_id) {
        setEditNationalId(parsed.national_id);
        filled.push("CIN");
      }
      if (!editPassportNumber.trim() && parsed.passport_number) {
        setEditPassportNumber(parsed.passport_number);
        filled.push("Passeport");
      }
      if (!editNationality.trim() && parsed.nationality) {
        setEditNationality(parsed.nationality);
        filled.push("Nationalité");
      }
      if (!editDateOfBirth.trim() && parsed.date_of_birth) {
        setEditDateOfBirth(parsed.date_of_birth);
        filled.push("Date de naissance");
      }
      if (!editPassportExpiry.trim() && parsed.passport_expiry) {
        setEditPassportExpiry(parsed.passport_expiry);
        filled.push("Expiration passeport");
      }

      setEditMrzInfo(
        filled.length > 0
          ? `Champs manquants complétés depuis MRZ : ${filled.join(", ")}.`
          : "Aucun champ vide à compléter depuis le scan MRZ."
      );
    } catch (err) {
      setEditError((err as Error).message);
    }
  };

  const createMutation = useMutation({
    mutationFn: (payload: ClientPayload) => clientsApi.create(payload),
    onSuccess: async () => {
      resetForm();
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (err) => setFormError((err as Error).message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ clientId, payload }: { clientId: string; payload: Partial<ClientPayload> }) =>
      clientsApi.update(clientId, payload),
    onSuccess: async () => {
      cancelEditing();
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (err) => setEditError((err as Error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (clientId: string) => clientsApi.remove(clientId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const normalizedPassport = passportNumber.trim().toUpperCase();
    if (normalizedPassport) {
      const localMatch = clients.find(
        (c) => (c.passport_number ?? "").trim().toUpperCase() === normalizedPassport
      );
      if (localMatch) {
        setFormError(
          `Doublon détecté : le demandeur ${localMatch.last_name} ${localMatch.first_name} porte déjà le numéro de passeport ${normalizedPassport}.`
        );
        return;
      }
      try {
        const remoteSearch = await clientsApi.list({ q: normalizedPassport, page: 1, page_size: 20 });
        const remoteMatch = asArray<ClientItem>(remoteSearch?.items).find(
          (c) => (c.passport_number ?? "").trim().toUpperCase() === normalizedPassport
        );
        if (remoteMatch) {
          setFormError(
            `Doublon détecté : le demandeur ${remoteMatch.last_name} ${remoteMatch.first_name} porte déjà le numéro de passeport ${normalizedPassport}.`
          );
          return;
        }
      } catch {
        // Si la pré-vérification réseau échoue, le backend validera l'unicité en 409 Conflict
      }
    }

    createMutation.mutate({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      nationality: nationality.trim().toUpperCase() || null,
      date_of_birth: dateOfBirth || null,
      national_id: nationalId.trim().toUpperCase() || null,
      passport_number: normalizedPassport || null,
      passport_issue_date: passportIssueDate || null,
      passport_expiry: passportExpiry || null,
      notes: notes.trim() || null,
    });
  };

  const handleSaveEdit = (clientId: string) => {
    setEditError(null);
    if (!editLastName.trim() || !editFirstName.trim()) {
      setEditError("Le nom et le prénom sont obligatoires.");
      return;
    }
    updateMutation.mutate({
      clientId,
      payload: {
        first_name: editFirstName.trim(),
        last_name: editLastName.trim(),
        email: editEmail.trim() || null,
        phone: editPhone.trim() || null,
        nationality: editNationality.trim().toUpperCase() || null,
        date_of_birth: editDateOfBirth || null,
        national_id: editNationalId.trim().toUpperCase() || null,
        passport_number: editPassportNumber.trim().toUpperCase() || null,
        passport_issue_date: editPassportIssueDate || null,
      passport_expiry: editPassportExpiry || null,
        notes: editNotes.trim() || null,
      },
    });
  };

  return (
    <section style={{ display: "grid", gap: "1.25rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.4rem" }}>Demandeurs & Clients</h1>
          <p style={{ margin: "0.2rem 0 0", color: "#64748b", fontSize: "0.9rem" }}>
            {data?.total ?? clients.length} demandeur(s) enregistré(s)
          </p>
        </div>

        <div style={{ position: "relative", minWidth: 260 }}>
          <Search size={15} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#64748b" }} />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Rechercher nom, passeport, CIN, email..."
            style={{ width: "100%", padding: "0.5rem 0.65rem 0.5rem 2rem", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: "0.88rem" }}
          />
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          background: "#fff",
          borderRadius: 12,
          border: "1px solid #e2e8f0",
          padding: "1.15rem",
          display: "grid",
          gap: "1rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Nouveau demandeur</h2>
          {mrzChecksumOk !== null && (
            <span
              style={{
                fontSize: "0.78rem",
                fontWeight: 600,
                padding: "0.2rem 0.6rem",
                borderRadius: 999,
                background: mrzChecksumOk ? "#dcfce7" : "#fef3c7",
                color: mrzChecksumOk ? "#15803d" : "#b45309",
              }}
            >
              {mrzChecksumOk ? "MRZ ICAO 9303 Vérifiée" : "MRZ à vérifier"}
            </span>
          )}
        </div>

        <div
          style={{
            background: "#f8fafc",
            borderRadius: 10,
            border: "1px solid #e2e8f0",
            padding: "0.95rem",
            display: "grid",
            gap: "0.75rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.4rem" }}>
            <strong style={{ fontSize: "0.92rem", color: "#0f172a" }}>
              Contrôle & Extraction MRZ Passeport (ICAO 9303 TD3)
            </strong>
            <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
              Remplit automatiquement uniquement les champs manquants ci-dessous
            </span>
          </div>

          <PassportMrzScanner
            onMrzExtracted={(extractedLine1, extractedLine2) => {
              setMrzLine1(extractedLine1);
              setMrzLine2(extractedLine2);
              applyMrzToMissingFields(extractedLine1, extractedLine2);
            }}
          />

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "0.65rem" }}>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.8rem", fontWeight: 500 }}>
              Ligne 1 MRZ (44 caractères)
              <input
                value={mrzLine1}
                onChange={(e) => setMrzLine1(e.target.value.toUpperCase())}
                placeholder="P<TUNNOM<<PRENOM<<<<<<<<<<<<<<<<<<<<<<<<<<<<"
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  letterSpacing: "0.03em",
                  padding: "0.48rem 0.65rem",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  fontSize: "0.85rem",
                }}
              />
            </label>

            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.8rem", fontWeight: 500 }}>
              Ligne 2 MRZ (44 caractères)
              <input
                value={mrzLine2}
                onChange={(e) => setMrzLine2(e.target.value.toUpperCase())}
                placeholder="X1234567<8TUN9001015M300101208123456<<<<<<04"
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  letterSpacing: "0.03em",
                  padding: "0.48rem 0.65rem",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  fontSize: "0.85rem",
                }}
              />
            </label>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              disabled={!mrzLine1.trim() || !mrzLine2.trim()}
              onClick={() => applyMrzToMissingFields(mrzLine1, mrzLine2)}
              style={{
                padding: "0.45rem 0.85rem",
                borderRadius: 8,
                border: "1px solid #cbd5e1",
                background: "#fff",
                color: "#0f172a",
                fontWeight: 600,
                fontSize: "0.83rem",
                cursor: !mrzLine1.trim() || !mrzLine2.trim() ? "not-allowed" : "pointer",
              }}
            >
              Extraire & remplir les champs manquants
            </button>
          </div>

          {mrzInfo && (
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", padding: "0.55rem 0.75rem", borderRadius: 8, background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", fontSize: "0.82rem" }}>
              <CheckCircle2 size={15} /> {mrzInfo}
            </div>
          )}
        </div>

        {formError && (
          <div role="alert" style={{ display: "flex", alignItems: "center", gap: "0.45rem", padding: "0.65rem 0.85rem", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: "0.85rem" }}>
            <ShieldAlert size={16} /> {formError}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "0.75rem" }}>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            Nom *
            <input required value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="BEN ALI" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            Prénom *
            <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Mohamed" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            N° Identité Nationale (CIN)
            <input value={nationalId} onChange={(e) => setNationalId(e.target.value.toUpperCase())} placeholder="08123456" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            N° Passeport
            <input value={passportNumber} onChange={(e) => setPassportNumber(e.target.value.toUpperCase())} placeholder="X1234567" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            Nationalité (ISO 3)
            <input maxLength={3} value={nationality} onChange={(e) => setNationality(e.target.value.toUpperCase())} placeholder="TUN" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            Date de naissance
            <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            Date de délivrance
            <input
              type="date"
              value={passportIssueDate}
              onChange={(e) => setPassportIssueDate(e.target.value)}
              style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }}
            />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            Date de délivrance
            <input type="date" value={passportIssueDate} onChange={(e) => setPassportIssueDate(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            Expiration passeport
            <input type="date" value={passportExpiry} onChange={(e) => setPassportExpiry(e.target.value)} style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            Téléphone
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+216 20 000 000" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@exemple.tn" style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
          </label>
        </div>

        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.82rem" }}>
          Notes internes
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observations éventuelles..." style={{ padding: "0.5rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
        </label>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={resetForm}
            style={{ padding: "0.5rem 0.85rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.85rem", cursor: "pointer" }}
          >
            Réinitialiser
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.55rem 1rem", borderRadius: 8, border: "none", background: "#1d4ed8", color: "#fff", fontWeight: 600, fontSize: "0.88rem", cursor: "pointer" }}
          >
            <UserPlus size={16} />
            {createMutation.isPending ? "Enregistrement..." : "Créer le demandeur"}
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" style={{ padding: "0.75rem", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c" }}>
          Erreur de chargement : {(error as Error).message}
        </div>
      )}

      {isLoading ? (
        <p>Chargement des demandeurs...</p>
      ) : (
        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
            <thead>
              <tr style={{ background: "#f8fafc", textAlign: "left", borderBottom: "1px solid #e2e8f0" }}>
                <th style={{ padding: "0.7rem 0.9rem" }}>Demandeur</th>
                <th style={{ padding: "0.7rem 0.9rem" }}>N° Identité / Passeport</th>
                <th style={{ padding: "0.7rem 0.9rem" }}>Nationalité</th>
                <th style={{ padding: "0.7rem 0.9rem" }}>Naissance</th>
                <th style={{ padding: "0.7rem 0.9rem" }}>Contact</th>
                <th style={{ padding: "0.7rem 0.9rem", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => {
                const isEditing = editingClientId === c.id;
                const missingFields = getMissingClientFields(c);
                return (
                  <Fragment key={c.id}>
                    <tr style={{ borderBottom: isEditing ? "none" : "1px solid #f1f5f9", background: isEditing ? "#f8fafc" : "#fff" }}>
                      <td style={{ padding: "0.7rem 0.9rem" }}>
                        <strong>{c.last_name} {c.first_name}</strong>
                        {missingFields.length > 0 && (
                          <span
                            title={`Informations manquantes : ${missingFields.join(", ")}`}
                            style={{
                              display: "inline-block",
                              marginLeft: "0.45rem",
                              padding: "0.1rem 0.45rem",
                              borderRadius: 999,
                              background: "#fef3c7",
                              color: "#b45309",
                              fontSize: "0.72rem",
                              fontWeight: 600,
                            }}
                          >
                            À compléter ({missingFields.join(", ")})
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "0.7rem 0.9rem", fontFamily: "ui-monospace, monospace" }}>
                        {c.passport_number ?? "—"}
                        {c.national_id ? <span style={{ display: "block", fontSize: "0.75rem", color: "#1d4ed8" }}>CIN: {c.national_id}</span> : null}
                        {c.passport_expiry ? <span style={{ display: "block", fontSize: "0.75rem", color: "#64748b" }}>Exp: {c.passport_expiry}</span> : null}
                      </td>
                      <td style={{ padding: "0.7rem 0.9rem" }}>{c.nationality ?? "—"}</td>
                      <td style={{ padding: "0.7rem 0.9rem" }}>{c.date_of_birth ?? "—"}</td>
                      <td style={{ padding: "0.7rem 0.9rem", color: "#475569" }}>
                        {c.phone || c.email ? `${c.phone ?? ""} ${c.email ? `• ${c.email}` : ""}` : (
                          <button
                            type="button"
                            onClick={() => startEditing(c)}
                            style={{
                              padding: "0.18rem 0.5rem",
                              borderRadius: 6,
                              border: "1px dashed #93c5fd",
                              background: "#eff6ff",
                              color: "#1d4ed8",
                              fontSize: "0.76rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            + Ajouter contact
                          </button>
                        )}
                      </td>
                      <td style={{ padding: "0.7rem 0.9rem", textAlign: "right" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                          <button
                            type="button"
                            aria-label={`Modifier ou compléter ${c.last_name} ${c.first_name}`}
                            title="Modifier / Compléter les informations"
                            onClick={() => (isEditing ? cancelEditing() : startEditing(c))}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.3rem",
                              padding: "0.35rem 0.55rem",
                              borderRadius: 6,
                              border: "1px solid #bfdbfe",
                              background: isEditing ? "#1d4ed8" : "#eff6ff",
                              color: isEditing ? "#fff" : "#1d4ed8",
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <Pencil size={13} />
                            <span>{isEditing ? "Fermer" : "Compléter"}</span>
                          </button>

                          <button
                            type="button"
                            aria-label={`Supprimer ${c.last_name} ${c.first_name}`}
                            title="Supprimer le demandeur"
                            onClick={() => {
                              if (window.confirm(`Supprimer le demandeur ${c.last_name} ${c.first_name} ?`)) {
                                deleteMutation.mutate(c.id);
                              }
                            }}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              padding: "0.35rem",
                              borderRadius: 6,
                              border: "1px solid #fca5a5",
                              background: "#fef2f2",
                              color: "#b91c1c",
                              cursor: "pointer",
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isEditing && (
                      <tr style={{ borderBottom: "1px solid #cbd5e1", background: "#f8fafc" }}>
                        <td colSpan={6} style={{ padding: "0.95rem 1.1rem" }}>
                          <div
                            style={{
                              background: "#fff",
                              borderRadius: 10,
                              border: "1px solid #cbd5e1",
                              padding: "1rem",
                              display: "grid",
                              gap: "0.85rem",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                              <strong style={{ fontSize: "0.95rem", color: "#0f172a" }}>
                                Compléter / Modifier la fiche de {c.last_name} {c.first_name}
                              </strong>
                              <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                                Renseignez les informations reçues du client puis enregistrez
                              </span>
                            </div>

                            <PassportMrzScanner
                              onMrzExtracted={(l1, l2) => applyMrzToEditMissingFields(l1, l2)}
                            />

                            {editMrzInfo && (
                              <div style={{ padding: "0.5rem 0.7rem", borderRadius: 8, background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", fontSize: "0.82rem" }}>
                                {editMrzInfo}
                              </div>
                            )}

                            {editError && (
                              <div role="alert" style={{ padding: "0.5rem 0.7rem", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: "0.82rem" }}>
                                {editError}
                              </div>
                            )}

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.7rem" }}>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                Nom *
                                <input value={editLastName} onChange={(e) => setEditLastName(e.target.value)} style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                Prénom *
                                <input value={editFirstName} onChange={(e) => setEditFirstName(e.target.value)} style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                Téléphone
                                <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="+216 20 000 000" style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                Email
                                <input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="client@exemple.tn" style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                N° Identité Nationale (CIN)
                                <input value={editNationalId} onChange={(e) => setEditNationalId(e.target.value.toUpperCase())} placeholder="08123456" style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                N° Passeport
                                <input value={editPassportNumber} onChange={(e) => setEditPassportNumber(e.target.value.toUpperCase())} placeholder="X1234567" style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                Nationalité (ISO 3)
                                <input maxLength={3} value={editNationality} onChange={(e) => setEditNationality(e.target.value.toUpperCase())} placeholder="TUN" style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                Date de naissance
                                <input type="date" value={editDateOfBirth} onChange={(e) => setEditDateOfBirth(e.target.value)} style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                Date de délivrance
                                <input type="date" value={editPassportIssueDate} onChange={(e) => setEditPassportIssueDate(e.target.value)} style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                              <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                                Expiration passeport
                                <input type="date" value={editPassportExpiry} onChange={(e) => setEditPassportExpiry(e.target.value)} style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                              </label>
                            </div>

                            <label style={{ display: "grid", gap: "0.2rem", fontSize: "0.8rem" }}>
                              Notes internes
                              <input value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="Observations éventuelles..." style={{ padding: "0.45rem", borderRadius: 6, border: "1px solid #cbd5e1" }} />
                            </label>

                            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                              <button
                                type="button"
                                onClick={cancelEditing}
                                style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.45rem 0.85rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.83rem", cursor: "pointer" }}
                              >
                                <X size={14} /> Annuler
                              </button>
                              <button
                                type="button"
                                disabled={updateMutation.isPending}
                                onClick={() => handleSaveEdit(c.id)}
                                style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.45rem 0.95rem", borderRadius: 8, border: "none", background: "#15803d", color: "#fff", fontWeight: 600, fontSize: "0.83rem", cursor: "pointer" }}
                              >
                                <Save size={14} />
                                {updateMutation.isPending ? "Enregistrement..." : "Enregistrer les modifications"}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {clients.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: "1.25rem", textAlign: "center", color: "#64748b" }}>
                    Aucun demandeur trouvé.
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