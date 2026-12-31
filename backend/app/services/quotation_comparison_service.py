from difflib import SequenceMatcher
import re
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models.quotation import QuotationRevision
from app.models.quotation_comparison import QuotationRevisionChange, QuotationRevisionComparison
from app.models.quotation_item import QuotationItem
from app.schemas.quotation_comparison import (
    QuotationItemFieldChange,
    QuotationRevisionChangeRead,
    QuotationRevisionComparisonRead,
    QuotationRevisionSummary,
)

COMPARABLE_FIELDS = ("section_name", "sl_no", "description", "quantity", "unit", "rate", "amount")
NUMERIC_FIELDS = {"quantity", "rate", "amount"}


def _normalize(value: str | None) -> str:
    if not value:
        return ""
    value = re.sub(r"\binches?\b|[\"″]", " inch ", value.casefold())
    return " ".join(re.sub(r"[^\w\s]", " ", value).split())


def _snapshot(item: QuotationItem) -> dict:
    return {
        "id": item.id,
        "section_name": item.section_name,
        "sl_no": item.sl_no,
        "description": item.description,
        "quantity": _as_float(item.quantity),
        "unit": item.unit,
        "rate": _as_float(item.rate),
        "amount": _as_float(item.amount),
        "source_sheet": item.source_sheet,
        "source_row": item.source_row,
    }


def _as_float(value) -> float | None:
    return None if value is None else float(value)


def _same_value(field: str, left, right) -> bool:
    if field in NUMERIC_FIELDS:
        if left is None or right is None:
            return left is right
        return Decimal(str(left)) == Decimal(str(right))
    if field in {"description", "section_name", "sl_no", "unit"}:
        return _normalize(left) == _normalize(right)
    return left == right


def _changed_fields(old: dict | None, new: dict | None) -> list[dict]:
    return [
        {"field": field, "old_value": old.get(field) if old else None, "new_value": new.get(field) if new else None}
        for field in COMPARABLE_FIELDS
        if old is None or new is None or not _same_value(field, old.get(field), new.get(field))
    ]


def _section_compatible(old: dict, new: dict) -> bool:
    old_section = _normalize(old.get("section_name"))
    new_section = _normalize(new.get("section_name"))
    return not old_section or not new_section or old_section == new_section


def _unit_compatible(old: dict, new: dict) -> bool:
    old_unit = _normalize(old.get("unit"))
    new_unit = _normalize(new.get("unit"))
    return not old_unit or not new_unit or old_unit == new_unit


def _build_matches(old_items: list[dict], new_items: list[dict]) -> list[tuple[int, int, str, float]]:
    unmatched_old = set(range(len(old_items)))
    unmatched_new = set(range(len(new_items)))
    matches: list[tuple[int, int, str, float]] = []

    def match_unique_best(score_for_pair, threshold: float, method: str) -> None:
        old_best: dict[int, tuple[float, int] | None] = {}
        new_best: dict[int, tuple[float, int] | None] = {}
        for old_index in unmatched_old:
            old_best[old_index] = None
        for new_index in unmatched_new:
            new_best[new_index] = None
        old_scores: dict[int, float | None] = {index: None for index in unmatched_old}
        new_scores: dict[int, float | None] = {index: None for index in unmatched_new}
        for old_index in unmatched_old:
            for new_index in unmatched_new:
                score = score_for_pair(old_index, new_index)
                if score is None or score < threshold:
                    continue
                current_old_score = old_scores[old_index]
                if current_old_score is None or score > current_old_score:
                    old_scores[old_index] = score
                    old_best[old_index] = (score, new_index)
                elif score == current_old_score:
                    old_best[old_index] = None

                current_new_score = new_scores[new_index]
                if current_new_score is None or score > current_new_score:
                    new_scores[new_index] = score
                    new_best[new_index] = (score, old_index)
                elif score == current_new_score:
                    new_best[new_index] = None

        for old_index, best in old_best.items():
            if best is None:
                continue
            score, new_index = best
            reverse_best = new_best.get(new_index)
            if reverse_best and reverse_best[1] == old_index:
                matches.append((old_index, new_index, method, score))
        for old_index, new_index, _, _ in matches:
            unmatched_old.discard(old_index)
            unmatched_new.discard(new_index)

    def reference_score(old_index: int, new_index: int) -> float | None:
        old, new = old_items[old_index], new_items[new_index]
        old_number = _normalize(old.get("sl_no"))
        new_number = _normalize(new.get("sl_no"))
        if not old_number or old_number != new_number:
            return None
        if not _section_compatible(old, new) or not _unit_compatible(old, new):
            return None
        return 98.0

    match_unique_best(reference_score, 98.0, "REFERENCE_CODE")

    def description_score(old_index: int, new_index: int) -> float | None:
        old, new = old_items[old_index], new_items[new_index]
        old_description = _normalize(old["description"])
        if not old_description or old_description != _normalize(new["description"]):
            return None
        if not _section_compatible(old, new) or not _unit_compatible(old, new):
            return None
        section_bonus = 1 if _normalize(old.get("section_name")) == _normalize(new.get("section_name")) else 0
        unit_bonus = 1 if _normalize(old.get("unit")) == _normalize(new.get("unit")) else 0
        return min(100.0, 97.0 + section_bonus + unit_bonus)

    match_unique_best(description_score, 97.0, "DESCRIPTION")

    def similarity_score(old_index: int, new_index: int) -> float | None:
        old, new = old_items[old_index], new_items[new_index]
        old_description = _normalize(old["description"])
        new_description = _normalize(new["description"])
        if not old_description or not new_description:
            return None
        ratio = SequenceMatcher(None, old_description, new_description).ratio()
        score = ratio * 90
        old_section = _normalize(old.get("section_name"))
        new_section = _normalize(new.get("section_name"))
        old_unit = _normalize(old.get("unit"))
        new_unit = _normalize(new.get("unit"))
        if old_section and old_section == new_section:
            score += 5
        elif old_section and new_section:
            score -= 10
        if old_unit and old_unit == new_unit:
            score += 5
        elif old_unit and new_unit:
            score -= 20
        return round(min(score, 100), 2)

    match_unique_best(similarity_score, 50.0, "RULE_BASED")
    return matches


def _change_type(old: dict | None, new: dict | None) -> str:
    if old is None:
        return "ADDED"
    if new is None:
        return "REMOVED"
    return "MODIFIED" if _changed_fields(old, new) else "UNCHANGED"


def _new_change(
    comparison_id: str,
    old_item_id: str | None,
    new_item_id: str | None,
    old_snapshot: dict | None,
    new_snapshot: dict | None,
    *,
    change_type: str,
    match_method: str,
    confidence: float | None = None,
    resolution: str = "AUTO",
) -> QuotationRevisionChange:
    return QuotationRevisionChange(
        comparison_id=comparison_id,
        old_item_id=old_item_id,
        new_item_id=new_item_id,
        old_snapshot=old_snapshot,
        new_snapshot=new_snapshot,
        change_type=change_type,
        match_method=match_method,
        confidence=confidence,
        resolution=resolution,
    )


def create_or_get_comparison(db: Session, revision_id: str) -> QuotationRevisionComparison:
    revision = db.scalar(
        select(QuotationRevision)
        .options(selectinload(QuotationRevision.items))
        .where(QuotationRevision.id == revision_id)
    )
    if revision is None:
        raise LookupError("Revision not found")

    existing = db.scalar(
        select(QuotationRevisionComparison)
        .options(selectinload(QuotationRevisionComparison.changes))
        .where(QuotationRevisionComparison.revision_id == revision.id)
    )
    if existing is not None:
        return _load_comparison(db, existing.id)

    previous_revision = db.scalar(
        select(QuotationRevision)
        .options(selectinload(QuotationRevision.items))
        .where(
            QuotationRevision.quotation_id == revision.quotation_id,
            QuotationRevision.revision_number < revision.revision_number,
        )
        .order_by(QuotationRevision.revision_number.desc())
        .limit(1)
    )
    old_items = [_snapshot(item) for item in previous_revision.items] if previous_revision else []
    new_items = [_snapshot(item) for item in revision.items]

    comparison = QuotationRevisionComparison(
        quotation_id=revision.quotation_id,
        previous_revision_id=previous_revision.id if previous_revision else None,
        revision_id=revision.id,
    )
    db.add(comparison)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        concurrent_comparison = db.scalar(
            select(QuotationRevisionComparison).where(QuotationRevisionComparison.revision_id == revision.id)
        )
        if concurrent_comparison is None:
            raise
        return _load_comparison(db, concurrent_comparison.id)
    matched_old: set[int] = set()
    matched_new: set[int] = set()
    changes: list[QuotationRevisionChange] = []

    for old_index, new_index, method, confidence in _build_matches(old_items, new_items):
        old, new = old_items[old_index], new_items[new_index]
        change_type = _change_type(old, new)
        resolution = "PENDING" if method == "RULE_BASED" and confidence < 95 else "AUTO"
        if resolution == "PENDING":
            change_type = "POSSIBLE_MATCH"
        changes.append(
            _new_change(
                comparison.id,
                old["id"],
                new["id"],
                old,
                new,
                change_type=change_type,
                match_method=method,
                confidence=confidence,
                resolution=resolution,
            )
        )
        matched_old.add(old_index)
        matched_new.add(new_index)

    for index, item in enumerate(old_items):
        if index not in matched_old:
            changes.append(
                _new_change(comparison.id, item["id"], None, item, None, change_type="REMOVED", match_method="NONE")
            )
    for index, item in enumerate(new_items):
        if index not in matched_new:
            changes.append(
                _new_change(comparison.id, None, item["id"], None, item, change_type="ADDED", match_method="NONE")
            )

    db.add_all(changes)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        concurrent_comparison = db.scalar(
            select(QuotationRevisionComparison).where(QuotationRevisionComparison.revision_id == revision.id)
        )
        if concurrent_comparison is None:
            raise
        return _load_comparison(db, concurrent_comparison.id)
    return _load_comparison(db, comparison.id)


def _load_comparison(db: Session, comparison_id: str) -> QuotationRevisionComparison:
    comparison = db.scalar(
        select(QuotationRevisionComparison)
        .options(
            joinedload(QuotationRevisionComparison.revision),
            joinedload(QuotationRevisionComparison.previous_revision),
            selectinload(QuotationRevisionComparison.changes),
        )
        .where(QuotationRevisionComparison.id == comparison_id)
    )
    if comparison is None:
        raise LookupError("Comparison not found")
    return comparison


def get_comparison(db: Session, comparison_id: str) -> QuotationRevisionComparison:
    return _load_comparison(db, comparison_id)


def resolve_possible_match(db: Session, comparison_id: str, change_id: str, decision: str) -> QuotationRevisionComparison:
    comparison = _load_comparison(db, comparison_id)
    change = next((item for item in comparison.changes if item.id == change_id), None)
    if change is None:
        raise LookupError("Comparison change not found")
    if change.change_type != "POSSIBLE_MATCH" or change.resolution != "PENDING":
        raise ValueError("Only unresolved possible matches can be resolved")

    old_snapshot = change.old_snapshot
    new_snapshot = change.new_snapshot
    if decision == "ACCEPT":
        change.change_type = _change_type(old_snapshot, new_snapshot)
        change.resolution = "CONFIRMED"
    elif decision == "REJECT":
        change.change_type = "ADDED"
        change.old_item_id = None
        change.old_snapshot = None
        change.confidence = None
        change.match_method = "MANUAL"
        change.resolution = "REJECTED"
        comparison.changes.append(
            _new_change(
                comparison.id,
                old_snapshot["id"],
                None,
                old_snapshot,
                None,
                change_type="REMOVED",
                match_method="MANUAL",
                resolution="REJECTED",
            )
        )
    else:
        raise ValueError("Decision must be ACCEPT or REJECT")

    db.commit()
    return _load_comparison(db, comparison_id)


def create_manual_match(
    db: Session,
    comparison_id: str,
    old_item_id: str,
    new_item_id: str,
) -> QuotationRevisionComparison:
    comparison = _load_comparison(db, comparison_id)
    removed = next(
        (change for change in comparison.changes if change.change_type == "REMOVED" and change.old_item_id == old_item_id),
        None,
    )
    added = next(
        (change for change in comparison.changes if change.change_type == "ADDED" and change.new_item_id == new_item_id),
        None,
    )
    if removed is None or added is None:
        raise ValueError("Choose one unmatched item from each revision")

    old_snapshot = removed.old_snapshot
    new_snapshot = added.new_snapshot
    db.delete(removed)
    db.delete(added)
    db.add(
        _new_change(
            comparison.id,
            old_item_id,
            new_item_id,
            old_snapshot,
            new_snapshot,
            change_type=_change_type(old_snapshot, new_snapshot),
            match_method="MANUAL",
            confidence=100,
            resolution="CONFIRMED",
        )
    )
    db.commit()
    return _load_comparison(db, comparison_id)


def comparison_read(comparison: QuotationRevisionComparison) -> QuotationRevisionComparisonRead:
    revision = comparison.revision
    previous = (
        db_previous_revision(comparison)
        if comparison.previous_revision_id
        else None
    )
    changes = []
    for change in comparison.changes:
        old = change.old_snapshot
        new = change.new_snapshot
        old_amount = Decimal(str(old.get("amount") or 0)) if old else Decimal(0)
        new_amount = Decimal(str(new.get("amount") or 0)) if new else Decimal(0)
        changes.append(
            QuotationRevisionChangeRead(
                id=change.id,
                old_item_id=change.old_item_id,
                new_item_id=change.new_item_id,
                change_type=change.change_type,
                match_method=change.match_method,
                confidence=_as_float(change.confidence),
                resolution=change.resolution,
                old_snapshot=old,
                new_snapshot=new,
                changed_fields=[QuotationItemFieldChange(**field) for field in _changed_fields(old, new)],
                financial_impact=float(new_amount - old_amount),
            )
        )
    return QuotationRevisionComparisonRead(
        id=comparison.id,
        quotation_id=comparison.quotation_id,
        previous_revision=previous,
        revision=QuotationRevisionSummary(
            id=revision.id,
            revision_number=revision.revision_number,
            label=revision.label,
            status=revision.status,
            subtotal=_as_float(revision.subtotal) or 0,
            grand_total=_as_float(revision.grand_total) or 0,
        ),
        created_at=comparison.created_at,
        changes=changes,
    )


def db_previous_revision(comparison: QuotationRevisionComparison) -> QuotationRevisionSummary:
    previous = comparison.previous_revision
    return QuotationRevisionSummary(
        id=previous.id,
        revision_number=previous.revision_number,
        label=previous.label,
        status=previous.status,
        subtotal=_as_float(previous.subtotal) or 0,
        grand_total=_as_float(previous.grand_total) or 0,
    )
