import re
from difflib import SequenceMatcher

from app.semantic.ontology import search_terminology


ALGORITHM_VERSION = "1.1"

# Canonical NPI fields and known source-system aliases.
NPI_FIELDS = {
    "component_id": [
        "component_id",
        "component",
        "part_no",
        "part_number",
        "part_id",
        "component_number",
        "supplier_item",
    ],
    "component_revision": [
        "component_revision",
        "revision",
        "revision_code",
        "drawing_rev",
        "drawing_revision",
        "part_revision",
    ],
    "material_id": [
        "material_id",
        "material_code",
        "resin_code",
        "raw_material_id",
    ],
    "material_grade": [
        "material_grade",
        "material_grade_code",
        "resin_grade",
        "grade",
    ],
    "supplier_id": [
        "supplier_id",
        "supplier_code",
        "vendor_code",
        "vendor_id",
    ],
    "supplier_part_number": [
        "supplier_item",
        "supplier_part_number",
        "vendor_part_number",
    ],
}


def normalize_column_name(column_name: str) -> str:
    """Normalize source column names for comparison."""
    value = column_name.strip().casefold()
    value = re.sub(r"[^a-z0-9]+", "_", value)
    return value.strip("_")


def calculate_similarity(source: str, candidate: str) -> float:
    """Return a string similarity score between 0 and 1."""
    return SequenceMatcher(
        None,
        normalize_column_name(source),
        normalize_column_name(candidate),
    ).ratio()


def suggest_mapping(source_column: str) -> dict:
    """
    Generate a mapping suggestion with ambiguity detection
    and provenance. Suggestions are never auto-approved.
    """
    if not source_column or not source_column.strip():
        raise ValueError("Source column cannot be empty.")

    normalized_source = normalize_column_name(source_column)

    # Keep the best matching alias for each target field.
    target_candidates = {}

    for target_field, aliases in NPI_FIELDS.items():
        best_for_target = None

        for alias in aliases:
            normalized_alias = normalize_column_name(alias)

            if normalized_source == normalized_alias:
                score = 1.0
                method = "exact_alias"
            else:
                score = calculate_similarity(
                    normalized_source,
                    normalized_alias,
                )
                method = "fuzzy_alias"

            candidate = {
                "target_field": target_field,
                "matched_alias": alias,
                "score": round(score, 4),
                "match_method": method,
            }

            if (
                best_for_target is None
                or candidate["score"] > best_for_target["score"]
            ):
                best_for_target = candidate

        if best_for_target:
            target_candidates[target_field] = best_for_target

    ranked_candidates = sorted(
        target_candidates.values(),
        key=lambda item: item["score"],
        reverse=True,
    )

    # Only retain plausible candidates.
    plausible_candidates = [
        item for item in ranked_candidates
        if item["score"] >= 0.65
    ][:5]

    best = plausible_candidates[0] if plausible_candidates else None
    second = (
        plausible_candidates[1]
        if len(plausible_candidates) > 1
        else None
    )

    ambiguous = False

    if best and second:
        # A close score between different target fields is ambiguous.
        if best["score"] - second["score"] <= 0.05:
            ambiguous = True

    terminology_matches = search_terminology(
        normalized_source.replace("_", " ")
    )

    if best is None:
        status = "unmatched"
        review_reason = "No sufficiently similar NPI field was found."
    elif ambiguous:
        status = "needs_review"
        review_reason = (
            "Multiple NPI target fields have similar match scores. "
            "An NPI reviewer must select the correct target."
        )
    else:
        status = "suggested"
        review_reason = (
            "A likely NPI target was identified. "
            "NPI approval is still required."
        )

    return {
        "source_field": source_column,
        "normalized_source_field": normalized_source,
        "suggested_target": (
            best["target_field"] if best else None
        ),
        "matched_alias": (
            best["matched_alias"] if best else None
        ),
        "confidence": (
            round(best["score"] * 100, 2) if best else 0
        ),
        "ambiguous": ambiguous,
        "review_reason": review_reason,
        "candidates": plausible_candidates,
        "provenance": {
            "algorithm": "NPI alias and string similarity matcher",
            "algorithm_version": ALGORITHM_VERSION,
            "match_method": (
                best["match_method"] if best else "no_match"
            ),
            "ontology_search_term": normalized_source.replace(
                "_", " "
            ),
            "ontology_matches": terminology_matches,
        },
        "status": status,
    }


def suggest_mappings(source_columns: list[str]) -> list[dict]:
    """Generate suggestions for a list of source columns."""
    return [
        suggest_mapping(column)
        for column in source_columns
    ]