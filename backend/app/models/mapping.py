from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.db import Base


def utc_now():
    return datetime.now(timezone.utc)


class MappingSuggestion(Base):
    __tablename__ = "mapping_suggestions"

    id = Column(Integer, primary_key=True, index=True)

    source_system = Column(String(100), nullable=False, index=True)
    source_field = Column(String(255), nullable=False)
    normalized_source_field = Column(String(255), nullable=False)

    suggested_target = Column(String(255), nullable=True)
    matched_alias = Column(String(255), nullable=True)
    confidence = Column(Integer, nullable=False, default=0)

    ambiguous = Column(Integer, nullable=False, default=0)
    status = Column(String(30), nullable=False, default="suggested")

    candidates = Column(JSON, nullable=False, default=list)
    provenance = Column(JSON, nullable=False, default=dict)
    review_reason = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )

    reviews = relationship(
        "MappingReview",
        back_populates="suggestion",
        cascade="all, delete-orphan",
        order_by="MappingReview.id",
    )


class MappingReview(Base):
    __tablename__ = "mapping_reviews"

    id = Column(Integer, primary_key=True, index=True)

    suggestion_id = Column(
        Integer,
        ForeignKey("mapping_suggestions.id"),
        nullable=False,
        index=True,
    )

    decision = Column(String(20), nullable=False)
    selected_target = Column(String(255), nullable=True)
    reviewer = Column(String(150), nullable=False)
    notes = Column(Text, nullable=True)

    reviewed_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )

    suggestion = relationship(
        "MappingSuggestion",
        back_populates="reviews",
    )
