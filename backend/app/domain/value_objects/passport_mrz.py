from dataclasses import dataclass
from datetime import date

WEIGHTS = (7, 3, 1)


def compute_icao_check_digit(field: str) -> str:
    total = 0
    for idx, ch in enumerate(field):
        if ch == "<":
            val = 0
        elif "0" <= ch <= "9":
            val = ord(ch) - ord("0")
        elif "A" <= ch <= "Z":
            val = ord(ch) - ord("A") + 10
        else:
            raise ValueError(f"Caractère MRZ invalide : {ch!r}")
        total += val * WEIGHTS[idx % 3]
    return str(total % 10)


def _normalize_td3_line(raw: str) -> str:
    cleaned = raw.strip().upper().replace(" ", "").replace("«", "<").replace("‹", "<")
    if len(cleaned) > 44:
        cleaned = cleaned[:44]
    elif len(cleaned) < 44:
        cleaned = cleaned.ljust(44, "<")
    return cleaned


def _parse_mrz_date(yymmdd: str, is_expiry: bool = False) -> date:
    if len(yymmdd) != 6 or not yymmdd.isdigit():
        raise ValueError(f"Date MRZ invalide : {yymmdd}")
    yy = int(yymmdd[0:2])
    mm = int(yymmdd[2:4])
    dd = int(yymmdd[4:6])
    year = (2000 + yy) if (is_expiry or yy <= 30) else (1900 + yy)
    return date(year, mm, dd)


@dataclass(frozen=True)
class PassportMRZ:
    document_type: str
    issuing_country: str
    last_name: str
    first_name: str
    passport_number: str
    nationality: str
    date_of_birth: date
    sex: str
    expiry_date: date
    personal_number_check_ok: bool
    raw_line_1: str
    raw_line_2: str

    @classmethod
    def parse(cls, line1: str, line2: str) -> "PassportMRZ":
        l1 = _normalize_td3_line(line1)
        l2 = _normalize_td3_line(line2)

        doc_type = l1[0:2].replace("<", "")
        issuing_country = l1[2:5].replace("<", "")
        names_raw = l1[5:44]
        parts = names_raw.split("<<", 1)
        last_name = parts[0].replace("<", " ").strip()
        first_name = (parts[1] if len(parts) > 1 else "").replace("<", " ").strip()

        passport_num_raw = l2[0:9]
        passport_cd = l2[9]
        if compute_icao_check_digit(passport_num_raw) != passport_cd:
            raise ValueError(
                f"Chiffre de contrôle du numéro de passeport invalide (reçu '{passport_cd}', attendu '{compute_icao_check_digit(passport_num_raw)}')."
            )

        nationality = l2[10:13].replace("<", "")
        dob_raw = l2[13:19]
        dob_cd = l2[19]
        if compute_icao_check_digit(dob_raw) != dob_cd:
            raise ValueError(
                f"Chiffre de contrôle de la date de naissance invalide (reçu '{dob_cd}', attendu '{compute_icao_check_digit(dob_raw)}')."
            )

        sex = l2[20]
        if sex not in {"M", "F", "<"}:
            raise ValueError("Code sexe MRZ invalide.")

        exp_raw = l2[21:27]
        exp_cd = l2[27]
        if compute_icao_check_digit(exp_raw) != exp_cd:
            raise ValueError(
                f"Chiffre de contrôle de la date d'expiration invalide (reçu '{exp_cd}', attendu '{compute_icao_check_digit(exp_raw)}')."
            )

        personal_raw = l2[28:42]
        personal_cd = l2[42]
        expected_personal_cd = compute_icao_check_digit(personal_raw)
        personal_check_ok = personal_cd == expected_personal_cd or (
            personal_raw == "<" * 14 and personal_cd in {"0", "<"}
        )

        composite_input = l2[0:10] + l2[13:20] + l2[21:43]
        composite_cd = l2[43]
        expected_composite_cd = compute_icao_check_digit(composite_input)
        if composite_cd != expected_composite_cd and personal_check_ok:
            raise ValueError(
                f"Chiffre de contrôle composite global invalide (reçu '{composite_cd}', attendu '{expected_composite_cd}')."
            )

        return cls(
            document_type=doc_type,
            issuing_country=issuing_country,
            last_name=last_name,
            first_name=first_name,
            passport_number=passport_num_raw.replace("<", ""),
            nationality=nationality,
            date_of_birth=_parse_mrz_date(dob_raw, is_expiry=False),
            sex="X" if sex == "<" else sex,
            expiry_date=_parse_mrz_date(exp_raw, is_expiry=True),
            personal_number_check_ok=personal_check_ok,
            raw_line_1=l1,
            raw_line_2=l2,
        )