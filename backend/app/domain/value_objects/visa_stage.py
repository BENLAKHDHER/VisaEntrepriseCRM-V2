from enum import StrEnum


class VisaStage(StrEnum):
    DRAFT = "DRAFT"
    DOCUMENTS_PENDING = "DOCUMENTS_PENDING"
    UNDER_REVIEW = "UNDER_REVIEW"
    READY_FOR_SUBMISSION = "READY_FOR_SUBMISSION"
    SUBMITTED = "SUBMITTED"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


ALLOWED_TRANSITIONS: dict[VisaStage, set[VisaStage]] = {
    VisaStage.DRAFT: {VisaStage.DOCUMENTS_PENDING},
    VisaStage.DOCUMENTS_PENDING: {VisaStage.UNDER_REVIEW, VisaStage.DRAFT},
    VisaStage.UNDER_REVIEW: {
        VisaStage.DOCUMENTS_PENDING,
        VisaStage.READY_FOR_SUBMISSION,
        VisaStage.REJECTED,
    },
    VisaStage.READY_FOR_SUBMISSION: {VisaStage.SUBMITTED, VisaStage.UNDER_REVIEW},
    VisaStage.SUBMITTED: {VisaStage.APPROVED, VisaStage.REJECTED},
    VisaStage.APPROVED: set(),
    VisaStage.REJECTED: {VisaStage.DOCUMENTS_PENDING},
}


def validate_stage_transition(current: VisaStage, target: VisaStage) -> None:
    allowed = ALLOWED_TRANSITIONS.get(current, set())
    if target not in allowed:
        allowed_labels = ", ".join(s.value for s in sorted(allowed)) or "aucune (état final)"
        raise ValueError(
            f"Transition interdite de {current.value} vers {target.value}. Transitions autorisées : {allowed_labels}."
        )