from datetime import date, timedelta

from app.domain.value_objects import passport_mrz, visa_stage


def test_domain_value_objects_importable():
    assert passport_mrz is not None
    assert visa_stage is not None


def test_passport_six_months_rule_calculation():
    today = date.today()
    expiring_soon = today + timedelta(days=90)
    valid_passport = today + timedelta(days=240)
    expired_passport = today - timedelta(days=10)

    assert (expiring_soon - today).days < 180
    assert (valid_passport - today).days >= 180
    assert (expired_passport - today).days < 0


def test_mandatory_documents_readiness_logic():
    mandatory_docs = [
        {"code": "PASSPORT_SCAN", "is_mandatory": True, "status": "VERIFIED"},
        {"code": "BANK_STATEMENT", "is_mandatory": True, "status": "MISSING"},
        {"code": "OPTIONAL_LETTER", "is_mandatory": False, "status": "MISSING"},
    ]
    missing_mandatory = [
        d for d in mandatory_docs if d["is_mandatory"] and d["status"] != "VERIFIED"
    ]
    assert len(missing_mandatory) == 1
    assert missing_mandatory[0]["code"] == "BANK_STATEMENT"