import { createWorker } from "tesseract.js";

export interface ExtractedMrzLines {
  line1: string;
  line2: string;
  rawText: string;
}

export interface RecognizePassportMrzOptions {
  bottomHalfOnly?: boolean;
  onProgress?: (statusLabel: string) => void;
}

function cleanMrzLine(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/[«‹»„“”]/g, "<")
    .replace(/[—–‐-]/g, "<")
    .replace(/[^A-Z0-9<]/g, "<");
}

function sanitizeMrzLine1(line: string): string {
  const upper = cleanMrzLine(line);
  if (upper.length < 10) return upper;
  const prefix = upper.slice(0, 5);
  let rest = upper.slice(5);
  rest = rest.replace(/(?:[KL<]{3,})[KL<]*/g, (m) => "<".repeat(m.length));
  rest = rest.replace(/<+[KL]+(?=<{2,}|$)/g, (m) => "<".repeat(m.length));
  return `${prefix}${rest}`;
}

function fitTo44Chars(line: string): string {
  if (line.length === 44) return line;
  if (line.length > 44) return line.slice(0, 44);
  return line.padEnd(44, "<");
}

async function preparePassportCanvas(file: File, bottomHalfOnly: boolean): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  try {
    const srcX = 0;
    const srcY = bottomHalfOnly ? Math.floor(bitmap.height * 0.45) : 0;
    const srcW = bitmap.width;
    const srcH = bottomHalfOnly ? bitmap.height - srcY : bitmap.height;

    const maxWidth = 1800;
    const scale = srcW > maxWidth ? maxWidth / srcW : 1;
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Impossible d'initialiser le contexte canvas pour l'OCR.");
    }

    ctx.filter = "grayscale(100%) contrast(145%)";
    ctx.drawImage(bitmap, srcX, srcY, srcW, srcH, 0, 0, targetW, targetH);
    return canvas;
  } finally {
    bitmap.close();
  }
}

export function extractMrzLinesFromText(rawText: string): { line1: string; line2: string } | null {
  const candidates = rawText
    .split(/\r?\n/)
    .map(cleanMrzLine)
    .filter((line) => line.length >= 25);

  if (candidates.length === 0) {
    return null;
  }

  let line1Index = candidates.findIndex((l) => /^P[A-Z<]/.test(l));
  if (line1Index === -1) {
    line1Index = 0;
  }

  const line1Raw = candidates[line1Index];
  const line2Raw = candidates[line1Index + 1] ?? candidates.find((_, idx) => idx !== line1Index);

  if (!line2Raw) {
    return null;
  }

  return {
    line1: fitTo44Chars(sanitizeMrzLine1(line1Raw)),
    line2: fitTo44Chars(line2Raw),
  };
}

export async function recognizePassportMrzFromImage(
  file: File,
  options: RecognizePassportMrzOptions = {}
): Promise<ExtractedMrzLines> {
  const { bottomHalfOnly = true, onProgress } = options;

  onProgress?.("Préparation de l'image passeport...");
  const canvas = await preparePassportCanvas(file, bottomHalfOnly);

  onProgress?.("Initialisation du moteur OCR MRZ...");
  const worker = await createWorker("eng");

  try {
    await worker.setParameters({
      tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<",
    });

    onProgress?.("Lecture des lignes MRZ ICAO 9303...");
    const { data } = await worker.recognize(canvas);
    const extracted = extractMrzLinesFromText(data.text);

    if (!extracted) {
      throw new Error("Aucune ligne MRZ détectée. Essayez de recadrer plus nettement la zone MRZ.");
    }

    return {
      line1: extracted.line1,
      line2: extracted.line2,
      rawText: data.text,
    };
  } finally {
    await worker.terminate();
  }
}