from fastapi import APIRouter

from app.schemas.npi import NPIProduct

router = APIRouter(
    prefix="/api/npi",
    tags=["NPI Product Management"]
)


@router.get("/model")
def get_npi_model():
    return {
        "name": "NPI Common Information Model",
        "version": "1.0",
        "domains": [
            "Product",
            "Component",
            "Material",
            "Supplier",
            "Manufacturing Process",
            "Quality Requirement",
            "Engineering Change"
        ]
    }


@router.post("/products", response_model=NPIProduct)
def create_npi_product(product: NPIProduct):
    return product
