from fastapi import APIRouter, Query
from fastapi.responses import PlainTextResponse

from app.semantic.ontology import (
    build_npi_ontology,
    search_terminology
)

router = APIRouter(
    prefix="/api/ontology",
    tags=["NPI Semantic Ontology"]
)


@router.get("/info")
def ontology_info():
    graph = build_npi_ontology()

    return {
        "name": "NPI Manufacturing Ontology",
        "format": "RDF / OWL / SKOS",
        "triple_count": len(graph),
        "status": "available"
    }


@router.get("/turtle", response_class=PlainTextResponse)
def get_ontology():
    graph = build_npi_ontology()
    return graph.serialize(format="turtle")


@router.get("/terms")
def find_terms(q: str = Query(..., min_length=1)):
    return {
        "search": q,
        "results": search_terminology(q)
    }
