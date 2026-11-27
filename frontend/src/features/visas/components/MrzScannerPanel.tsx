import { useState, type ClipboardEvent, type FormEvent } from "react";
import { CheckCircle2, ScanLine, Sparkles } from "lucide-react";

interface MrzScannerPanelProps {
  mrzVerified: boolean;
  mrzData: Record<string, string> | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onVerify: (line1: string, line2: string, syncClient: boolean) => Promise<void>;
}

const SAMPLE_LINE_1 = "P<TUNBEN<ALI<<MOHAMED<<<<<<<<<<<<<<<<<<<<<<<";
const SAMPLE_LINE_2 = "Y1234567<1TUN8504124M3006154<<<<<<<<<<<<<<00";

export function MrzScannerPanel({
  mrzVerified,
  mrzData,
  isSubmitting,
  errorMessage,
  onVerify,
}: MrzScannerPanelProps) {
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [syncClient, setSyncClient] = useState(true);

  const handlePasteLine1 = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").toUpperCase().replace(/\s+/g, "");
    if (pasted.length >= 45) {
      e.preventDefault();
      setLine1(pasted.slice(0, 44));
      setLine2(pasted.slice(44, 88));
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      await onVerify(line1.trim().toUpperCase(), line2.trim().toUpperCase(), syncClient);
    } catch {
      // L'erreur est affichée via errorMessage
    }
  };

  return (
    <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #e2e8f0", padding: "1.15rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <ScanLine size={18} color="#1d4ed8" />
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Contrôle MRZ Passeport (ICAO 9303)</h2>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={() => { setLine1(SAMPLE_LINE_1); setLine2(SAMPLE_LINE_2); }}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", padding: "0.28rem 0.6rem", borderRadius: 6, border: "1px solid #cbd5e1", background: "#f8fafc", fontSize: "0.78rem", cursor: "pointer" }}
          >
            <Sparkles size={13} />
            Exemple ICAO 9303
          </button>

          {mrzVerified && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.8rem", fontWeight: 600, color: "#15803d", background: "#dcfce7", padding: "0.25rem 0.6rem", borderRadius: 999 }}>
              <CheckCircle2 size={14} />
              MRZ Validée
            </span>
          )}
        </div>
      </div>

      {mrzData && (
        <div style={{ padding: "0.7rem", borderRadius: 8, background: "#f8fafc", border: "1px solid #e2e8f0", marginBottom: "0.85rem", fontSize: "0.85rem", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "0.4rem" }}>
          <div><strong>Passeport :</strong> {mrzData.passport_number}</div>
          <div><strong>Titulaire :</strong> {mrzData.last_name} {mrzData.first_name}</div>
          <div><strong>Nationalité :</strong> {mrzData.nationality}</div>
          <div><strong>Expiration :</strong> {mrzData.expiry_date}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.6rem" }}>
        <div style={{ display: "grid", gap: "0.2rem" }}>
          <input
            required
            maxLength={60}
            value={line1}
            onPaste={handlePasteLine1}
            onChange={(e) => setLine1(e.target.value.toUpperCase())}
            placeholder="Ligne 1 MRZ (44 caractères : P<TUN...)"
            style={{ fontFamily: "monospace", padding: "0.5rem 0.65rem", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
          />
          <span style={{ fontSize: "0.75rem", color: line1.length === 44 ? "#15803d" : "#64748b", textAlign: "right" }}>
            Ligne 1 : {line1.length} / 44 caractères
          </span>
        </div>

        <div style={{ display: "grid", gap: "0.2rem" }}>
          <input
            required
            maxLength={60}
            value={line2}
            onChange={(e) => setLine2(e.target.value.toUpperCase())}
            placeholder="Ligne 2 MRZ (44 caractères)"
            style={{ fontFamily: "monospace", padding: "0.5rem 0.65rem", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
          />
          <span style={{ fontSize: "0.75rem", color: line2.length === 44 ? "#15803d" : "#64748b", textAlign: "right" }}>
            Ligne 2 : {line2.length} / 44 caractères
          </span>
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "0.82rem", color: "#475569" }}>
          <input type="checkbox" checked={syncClient} onChange={(e) => setSyncClient(e.target.checked)} />
          Synchroniser automatiquement la fiche client avec les données MRZ
        </label>

        {errorMessage && (
          <div role="alert" style={{ padding: "0.55rem", borderRadius: 6, background: "#fef2f2", color: "#b91c1c", fontSize: "0.82rem" }}>
            {errorMessage}
          </div>
        )}

        <div>
          <button type="submit" disabled={isSubmitting} style={{ padding: "0.5rem 0.9rem", borderRadius: 8, border: "none", background: "#0f172a", color: "#fff", fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}>
            {isSubmitting ? "Vérification..." : "Valider les sommes de contrôle ICAO 9303"}
          </button>
        </div>
      </form>
    </div>
  );
}