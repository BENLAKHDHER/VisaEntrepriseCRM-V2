export interface ParsedTd3Mrz {
  document_code: string;
  issuing_state: string;
  last_name: string;
  first_name: string;
  passport_number: string;
  national_id: string | null;
  nationality: string;
  date_of_birth: string | null;
  sex: string | null;
  passport_expiry: string | null;
  checksum_valid: boolean;
}

const MRZ_WEIGHTS = [7, 3, 1];

function charValue(ch: string): number {
  if (ch >= "0" && ch <= "9") return ch.charCodeAt(0) - 48;
  if (ch >= "A" && ch <= "Z") return ch.charCodeAt(0) - 55;
  return 0;
}

function computeCheckDigit(field: string): string {
  let sum = 0;
  for (let i = 0; i < field.length; i += 1) {
    sum += charValue(field[i]) * MRZ_WEIGHTS[i % 3];
  }
  return String(sum % 10);
}

function sanitizeMrzNameSection(rawSection: string): string {
  const doubleSepIndex = rawSection.indexOf("<<");
  if (doubleSepIndex === -1) {
    return rawSection.replace(/([KL]){3,}[KL<]*/g, (m) => "<".repeat(m.length));
  }

  const surnamePart = rawSection.slice(0, doubleSepIndex);
  let givenPart = rawSection.slice(doubleSepIndex + 2);

  givenPart = givenPart.replace(/(?:[KL<]{3,})[KL<]*/g, (m) => "<".repeat(m.length));
  givenPart = givenPart.replace(/<+[KL]+(?=<{2,}|$)/g, (m) => "<".repeat(m.length));
  givenPart = givenPart.replace(/([A-Z]{2,})<([KL])(?=[KL<]{2,}|$)/g, (_all, word: string) => `${word}<<`);

  return `${surnamePart}<<${givenPart}`;
}

function normalizeNamePart(raw: string): string {
  return raw
    .replace(/<+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function parseMrzDate(yymmdd: string, kind: "birth" | "expiry"): string | null {
  if (!/^\d{6}$/.test(yymmdd)) return null;
  const yy = Number(yymmdd.slice(0, 2));
  const mm = Number(yymmdd.slice(2, 4));
  const dd = Number(yymmdd.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;

  const currentYearTwoDigits = new Date().getUTCFullYear() % 100;
  let fullYear: number;
  if (kind === "birth") {
    fullYear = yy > currentYearTwoDigits ? 1900 + yy : 2000 + yy;
  } else {
    fullYear = yy >= 70 ? 1900 + yy : 2000 + yy;
  }

  const mmStr = String(mm).padStart(2, "0");
  const ddStr = String(dd).padStart(2, "0");
  return `${fullYear}-${mmStr}-${ddStr}`;
}

function normalizeDigitsForNationalId(raw: string): string {
  return raw
    .replace(/<+/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1")
    .trim();
}

export function extractNationalIdFromText(rawText: string): string | null {
  const upper = rawText.toUpperCase();
  const labeledMatch = upper.match(/(?:CIN|ID\s*NATIONAL|NATIONAL\s*ID|CARTE\s*D'IDENTITE|N[°O]\s*CIN)\s*[:#-]?\s*([0-9]{6,14})/);
  if (labeledMatch?.[1]) {
    return labeledMatch[1];
  }
  return null;
}

export function parseTd3MrzLines(rawLine1: string, rawLine2: string): ParsedTd3Mrz {
  const l1 = rawLine1.trim().toUpperCase().replace(/\s+/g, "");
  const l2 = rawLine2.trim().toUpperCase().replace(/\s+/g, "");

  if (l1.length !== 44 || l2.length !== 44) {
    throw new Error(
      `Format MRZ TD3 invalide : chaque ligne doit contenir exactement 44 caractères (actuellement ${l1.length} et ${l2.length}).`
    );
  }

  const documentCode = l1.slice(0, 2).replace(/</g, "");
  const issuingState = l1.slice(2, 5).replace(/</g, "");
  const cleanedNameSection = sanitizeMrzNameSection(l1.slice(5, 44));
  const [rawSurname = "", rawGiven = ""] = cleanedNameSection.split("<<");

  const passportRaw = l2.slice(0, 9);
  const passportCheck = l2[9];
  const nationality = l2.slice(10, 13).replace(/</g, "");
  const birthRaw = l2.slice(13, 19);
  const birthCheck = l2[19];
  const sexRaw = l2[20];
  const expiryRaw = l2.slice(21, 27);
  const expiryCheck = l2[27];

  // Positions 29 à 36 (index 28..35), suivies du chevron en position 37 (index 36)
  const pos29To36Raw = l2.slice(28, 36);
  const normalizedPos29To36 = normalizeDigitsForNationalId(pos29To36Raw);
  const nationalId = /^[0-9]{6,10}$/.test(normalizedPos29To36)
    ? normalizedPos29To36
    : extractNationalIdFromText(`${rawLine1} ${rawLine2}`);

  const checksumValid =
    computeCheckDigit(passportRaw) === passportCheck &&
    computeCheckDigit(birthRaw) === birthCheck &&
    computeCheckDigit(expiryRaw) === expiryCheck;

  return {
    document_code: documentCode,
    issuing_state: issuingState,
    last_name: rawSurname.replace(/<+/g, " ").trim().toUpperCase(),
    first_name: normalizeNamePart(rawGiven),
    passport_number: passportRaw.replace(/</g, "").trim(),
    national_id: nationalId,
    nationality,
    date_of_birth: parseMrzDate(birthRaw, "birth"),
    sex: sexRaw === "M" || sexRaw === "F" ? sexRaw : null,
    passport_expiry: parseMrzDate(expiryRaw, "expiry"),
    checksum_valid: checksumValid,
  };
}