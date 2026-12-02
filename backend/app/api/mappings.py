from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import get_db
from app.models.mapping import MappingSuggestion, MappingReview
from app.services.mapping_engine import suggest_mappings


router = APIRouter(
    prefix="/api/mappings",
    tags=["NPI Automatic Schema Mapping"]
)


class MappingRequest(BaseModel):
    source_system: str = Field(min_length=1, max_length=100)
    source_columns: list[str] = Field(min_length=1)


class MappingDecision(BaseModel):
    suggestion_id: int
    decision: Literal["approved", "rejected"]
    reviewer: str = Field(min_length=1, max_length=150)
    selected_target: str | None = None
    notes: str | None = None


def suggestion_to_dict(item):
    return {
        "id": item.id,
        "source_system": item.source_system,
        "source_field": item.source_field,
        "normalized_source_field": item.normalized_source_field,
        "suggested_target": item.suggested_target,
        "matched_alias": item.matched_alias,
        "confidence": item.confidence,
        "ambiguous": bool(item.ambiguous),
        "status": item.status,
        "candidates": item.candidates,
        "provenance": item.provenance,
        "review_reason": item.review_reason,
        "created_at": item.created_at,
    }


@router.post("/suggest")
def create_mapping_suggestions(
    request: MappingRequest,
    db: Session = Depends(get_db),
):
    suggestions = suggest_mappings(request.source_columns)

    saved_suggestions = []

    for result in suggestions:
        item = MappingSuggestion(
            source_system=request.source_system,
            source_field=result["source_field"],
            normalized_source_field=result["normalized_source_field"],
            suggested_target=result["suggested_target"],
            matched_alias=result["matched_alias"],
            confidence=round(result["confidence"]),
            ambiguous=result["ambiguous"],
            status=result["status"],
            candidates=result["candidates"],
            provenance=result["provenance"],
            review_reason=result["review_reason"],
        )

        db.add(item)
        saved_suggestions.append(item)

    db.commit()

    for item in saved_suggestions:
        db.refresh(item)

    return {
        "source_system": request.source_system,
        "mapping_count": len(saved_suggestions),
        "status": "suggestions_saved",
        "mappings": [
            suggestion_to_dict(item)
            for item in saved_suggestions
        ],
    }


@router.get("/suggestions")
def get_mapping_suggestions(
    source_system: str | None = None,
    status: str | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(MappingSuggestion)

    if source_system:
        query = query.filter(
            MappingSuggestion.source_system == source_system
        )

    if status:
        query = query.filter(
            MappingSuggestion.status == status
        )

    items = query.order_by(
        MappingSuggestion.id.desc()
    ).all()

    return {
        "count": len(items),
        "suggestions": [
            suggestion_to_dict(item)
            for item in items
        ],
    }


@router.post("/review")
def review_mapping(
    decision: MappingDecision,
    db: Session = Depends(get_db),
):
    suggestion = db.query(MappingSuggestion).filter(
        MappingSuggestion.id == decision.suggestion_id
    ).first()

    if suggestion is None:
        raise HTTPException(
            status_code=404,
            detail="Mapping suggestion not found.",
        )

    if suggestion.status in ["approved", "rejected"]:
        raise HTTPException(
            status_code=409,
            detail=(
                "This suggestion has already been reviewed. "
                "Create a new suggestion if another review is needed."
            ),
        )

    if decision.decision == "approved":
        if not decision.selected_target:
            raise HTTPException(
                status_code=400,
                detail="Select an NPI target field before approval.",
            )

        valid_targets = [
            candidate["target_field"]
            for candidate in suggestion.candidates
        ]

        if decision.selected_target not in valid_targets:
            raise HTTPException(
                status_code=400,
                detail=(
                    "The selected target is not one of the "
                    "suggested candidates."
                ),
            )

        suggestion.suggested_target = decision.selected_target

    review = MappingReview(
        suggestion_id=suggestion.id,
        decision=decision.decision,
        selected_target=decision.selected_target,
        reviewer=decision.reviewer,
        notes=decision.notes,
    )

    suggestion.status = decision.decision

    db.add(review)
    db.commit()
    db.refresh(suggestion)
    db.refresh(review)

    return {
        "message": "Mapping review recorded.",
        "suggestion_id": suggestion.id,
        "status": suggestion.status,
        "selected_target": suggestion.suggested_target,
        "review": {
            "id": review.id,
            "decision": review.decision,
            "reviewer": review.reviewer,
            "notes": review.notes,
            "reviewed_at": review.reviewed_at,
        },
    }


@router.get("/reviews")
def get_mapping_reviews(
    suggestion_id: int | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(MappingReview)

    if suggestion_id is not None:
        query = query.filter(
            MappingReview.suggestion_id == suggestion_id
        )

    reviews = query.order_by(
        MappingReview.id.desc()
    ).all()

    return {
        "count": len(reviews),
        "reviews": [
            {
                "id": review.id,
                "suggestion_id": review.suggestion_id,
                "decision": review.decision,
                "selected_target": review.selected_target,
                "reviewer": review.reviewer,
                "notes": review.notes,
                "reviewed_at": review.reviewed_at,
            }
            for review in reviews
        ],
    }
