import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { ClientItem, ClientPayload } from "../api/clientsApi";

interface ClientFormModalProps {
  initialClient?: ClientItem | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: ClientPayload) => Promise<void>;
}

export function ClientFormModal({
  initialClient,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: ClientFormModalProps) {
  const [firstName, setFirstName] = useState(initialClient?.first_name ?? "");
  const [lastName, setLastName] = useState(initialClient?.last_name ?? "");
  const [email, setEmail] = useState(initialClient?.email ?? "");
  const [phone, setPhone] = useState(initialClient?.phone ?? "");
  const [nationality, setNationality] = useState(initialClient?.nationality ?? "TUN");
  const [dateOfBirth, setDateOfBirth] = useState(initialClient?.date_of_birth ?? "");
  const [passportNumber, setPassportNumber] = useState(initialClient?.passport_number ?? "");
  const [passportIssueDate, setPassportIssueDate] = useState(initialClient?.passport_issue_date ?? "");
  const [passportExpiry, setPassportExpiry] = useState(initialClient?.passport_expiry ?? "");
  const [notes, setNotes] = useState(initialClient?.notes ?? "");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await onSubmit({
      first_name: firstName,
      last_name: lastName,
      email: email.trim() || null,
      phone: phone.trim() || null,
      nationality: nationality.trim() || null,
      date_of_birth: dateOfBirth || null,
      passport_number: passportNumber.trim() || null,
      passport_issue_date: passportIssueDate || null,
      passport_expiry: passportExpiry || null,
      notes: notes.trim() || null,
    });
  };

  const inputStyle = {
    width: "100%",
    padding: "0.55rem 0.7rem",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: "0.9rem",
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.45)", display: "grid", placeItems: "center", padding: "1rem", zIndex: 50 }}>
      <div style={{ width: "100%", maxWidth: 560, background: "#ffffff", borderRadius: 12, padding: "1.5rem", boxShadow: "0 10px 30px rgba(0,0,0,0.15)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h2 style={{ margin: 0, fontSize: "1.15rem" }}>
            {initialClient ? "Modifier le demandeur" : "Nouveau demandeur"}
          </h2>
          <button type="button" onClick={onClose} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer" }}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.85rem" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Prénom *
              <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Nom *
              <input required value={lastName} onChange={(e) => setLastName(e.target.value)} style={inputStyle} />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Téléphone
              <input value={phone} onChange={(e) => setPhone(e.target.value)} style={inputStyle} />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              N° Passeport
              <input value={passportNumber} onChange={(e) => setPassportNumber(e.target.value)} style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Date de délivrance
              <input type="date" value={passportIssueDate} onChange={(e) => setPassportIssueDate(e.target.value)} style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Expiration passeport
              <input type="date" value={passportExpiry} onChange={(e) => setPassportExpiry(e.target.value)} style={inputStyle} />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Nationalité (ISO-3)
              <input maxLength={3} value={nationality} onChange={(e) => setNationality(e.target.value)} style={inputStyle} />
            </label>
            <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
              Date de naissance
              <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} style={inputStyle} />
            </label>
          </div>

          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
            Notes internes
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} style={inputStyle} />
          </label>

          {errorMessage && (
            <div role="alert" style={{ padding: "0.6rem", borderRadius: 8, background: "#fef2f2", color: "#b91c1c", fontSize: "0.85rem" }}>
              {errorMessage}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.5rem" }}>
            <button type="button" onClick={onClose} style={{ padding: "0.55rem 0.9rem", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer" }}>
              Annuler
            </button>
            <button type="submit" disabled={isSubmitting} style={{ padding: "0.55rem 1rem", borderRadius: 8, border: "none", background: "#1d4ed8", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
              {isSubmitting ? "Enregistrement..." : "Enregistrer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}