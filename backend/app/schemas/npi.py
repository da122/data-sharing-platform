from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class NPIBaseModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Supplier(NPIBaseModel):
    supplier_id: str
    supplier_name: str
    supplier_part_number: str | None = None


class Material(NPIBaseModel):
    material_id: str
    material_name: str
    material_grade: str | None = None
    supplier_id: str | None = None
    specification_revision: str | None = None


class Component(NPIBaseModel):
    component_id: str
    component_name: str
    component_revision: str
    description: str | None = None
    material_id: str | None = None
    drawing_number: str | None = None


class ProcessParameter(NPIBaseModel):
    parameter_id: str
    parameter_name: str
    value: Decimal
    unit: str
    minimum_value: Decimal | None = None
    maximum_value: Decimal | None = None


class ProcessStep(NPIBaseModel):
    process_step_id: str
    process_name: str
    department: Literal[
        "NPI",
        "Molding",
        "Assembly",
        "Packaging",
        "Quality",
        "Other"
    ]
    sequence: int = Field(ge=1)
    parameters: list[ProcessParameter] = Field(default_factory=list)


class QualityRequirement(NPIBaseModel):
    requirement_id: str
    requirement_name: str
    description: str | None = None
    acceptance_criteria: str
    specification_revision: str


class EngineeringChange(NPIBaseModel):
    change_id: str
    change_description: str
    affected_component_ids: list[str] = Field(default_factory=list)
    change_date: date | None = None
    status: Literal[
        "proposed",
        "under_review",
        "approved",
        "implemented",
        "rejected"
    ] = "proposed"


class NPIProduct(NPIBaseModel):
    product_id: str
    product_name: str
    product_family: str
    product_revision: str

    lifecycle_status: Literal[
        "concept",
        "development",
        "design_verification",
        "design_validation",
        "process_validation",
        "production_transfer",
        "commercial_production",
        "obsolete"
    ] = "development"

    intended_use: str | None = None

    components: list[Component] = Field(default_factory=list)
    materials: list[Material] = Field(default_factory=list)
    suppliers: list[Supplier] = Field(default_factory=list)
    process_steps: list[ProcessStep] = Field(default_factory=list)
    quality_requirements: list[QualityRequirement] = Field(
        default_factory=list
    )
    engineering_changes: list[EngineeringChange] = Field(
        default_factory=list
    )
