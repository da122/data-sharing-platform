from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.mapping_engine import suggest_mappings


router = APIRouter(
    prefix="/api/mappings",
    tags=["NPI Automatic Schema Mapping"]
)


class MappingRequest(BaseModel):
    source_system: str
    source_columns: list[str] = Field(min_length=1)


class MappingDecision(BaseModel):
    source_system: str
    source_field: str
    target_field: str
    decision: Literal["approved", "rejected"]


# Temporary in-memory review store.
# We will replace this with database persistence later.
mapping_decisions = []


@router.post("/suggest")
def create_mapping_suggestions(request: MappingRequest):

    suggestions = suggest_mappings(request.source_columns)

    return {
        "source_system": request.source_system,
        "mapping_count": len(suggestions),
        "status": "suggestions_generated",
        "mappings": suggestions,
    }


@router.post("/review")
def review_mapping(decision: MappingDecision):

    mapping_decisions.append({
        "source_system": decision.source_system,
        "source_field": decision.source_field,
        "target_field": decision.target_field,
        "status": decision.decision,
    })

    return {
        "message": "Mapping review recorded",
        "mapping": mapping_decisions[-1],
    }


@router.get("/reviews")
def get_mapping_reviews():

    return {
        "count": len(mapping_decisions),
        "reviews": mapping_decisions,
    }