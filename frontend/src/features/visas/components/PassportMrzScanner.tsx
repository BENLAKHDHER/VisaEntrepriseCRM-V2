import { useState } from "react";
import { Camera, Loader2, ScanLine } from "lucide-react";
import { recognizePassportMrzFromImage } from "../utils/mrzOcr";

interface PassportMrzScannerProps {
  onMrzExtracted: (line1: string, line2: string) => void;
}

export function PassportMrzScanner({ onMrzExtracted }: PassportMrzScannerProps) {
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [isOcrRunning, setIsOcrRunning] = useState(false);
  const [bottomHalfOnly, setBottomHalfOnly] = useState(true);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setOcrError(null);
    setOcrStatus(null);
    setIsOcrRunning(true);

    try {
      const extracted = await recognizePassportMrzFromImage(file, {
        bottomHalfOnly,
        onProgress: (label) => setOcrStatus(label),
      });
      onMrzExtracted(extracted.line1, extracted.line2);
      setOcrStatus("2 lignes MRZ extraites automatiquement — vérifiez avant validation.");
    } catch (err) {
      setOcrError((err as Error).message || "Impossible de lire la zone MRZ sur cette image.");
      setOcrStatus(null);
    } finally {
      setIsOcrRunning(false);
    }
  };

  return (
    <div
      style={{
        padding: "0.85rem",
        borderRadius: 10,
        background: "#f8fafc",
        border: "1px dashed #94a3b8",
        display: "grid",
        gap: "0.6rem",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.6rem",
        }}
      >
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.45rem",
            padding: "0.45rem 0.8rem",
            borderRadius: 8,
            background: isOcrRunning ? "#e2e8f0" : "#1d4ed8",
            color: isOcrRunning ? "#334155" : "#ffffff",
            fontSize: "0.85rem",
            fontWeight: 600,
            cursor: isOcrRunning ? "not-allowed" : "pointer",
          }}
        >
          {isOcrRunning ? <Loader2 size={15} /> : <Camera size={15} />}
          <span>{isOcrRunning ? "Analyse en cours..." : "Scanner photo / scan passeport"}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            disabled={isOcrRunning}
            style={{ display: "none" }}
            onChange={(e) => {
              const selected = e.target.files?.[0];
              e.currentTarget.value = "";
              void handleFileChange(selected);
            }}
          />
        </label>

        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.4rem",
            fontSize: "0.82rem",
            color: "#475569",
            cursor: "pointer",
          }}
        >
          <ScanLine size={15} />
          <input
            type="checkbox"
            checked={bottomHalfOnly}
            disabled={isOcrRunning}
            onChange={(e) => setBottomHalfOnly(e.target.checked)}
          />
          <span>Recadrer bande basse (MRZ)</span>
        </label>
      </div>

      {ocrStatus && (
        <div style={{ fontSize: "0.82rem", color: "#1d4ed8", fontWeight: 500 }}>{ocrStatus}</div>
      )}

      {ocrError && (
        <div
          role="alert"
          style={{
            fontSize: "0.82rem",
            color: "#b91c1c",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            padding: "0.5rem 0.65rem",
            borderRadius: 6,
          }}
        >
          {ocrError}
        </div>
      )}
    </div>
  );
}