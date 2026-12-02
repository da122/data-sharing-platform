from rdflib import Graph, Namespace, Literal, RDF, RDFS, OWL, SKOS
from rdflib.namespace import XSD


NPI = Namespace("https://example.org/npi-ontology#")

def build_npi_ontology():
    graph = Graph()

    graph.bind("npi", NPI)
    graph.bind("owl", OWL)
    graph.bind("rdfs", RDFS)
    graph.bind("skos", SKOS)

    # Ontology declaration
    graph.add((NPI.Ontology, RDF.type, OWL.Ontology))
    graph.add((
        NPI.Ontology,
        RDFS.label,
        Literal("NPI Manufacturing Ontology")
    ))

    # Core OWL classes
    classes = {
        "Product": "A product introduced through the NPI lifecycle",
        "ProductRevision": "A controlled revision of a product",
        "Component": "A component belonging to a product",
        "Material": "A material used to manufacture a component",
        "Supplier": "An external organization supplying materials or components",
        "ManufacturingProcess": "A process used to manufacture or package a product",
        "ProcessStep": "An individual step within a manufacturing process",
        "ProcessParameter": "A measurable parameter of a process",
        "QualityRequirement": "An approved quality requirement",
        "EngineeringChange": "A controlled change to product or process information",
        "ManufacturingDepartment": "An internal department involved in manufacturing"
    }

    for class_name, description in classes.items():
        class_uri = NPI[class_name]

        graph.add((class_uri, RDF.type, OWL.Class))
        graph.add((class_uri, RDFS.label, Literal(class_name)))
        graph.add((class_uri, RDFS.comment, Literal(description)))

    # Object properties describe relationships between entities
    object_properties = {
        "hasComponent": (NPI.Product, NPI.Component),
        "usesMaterial": (NPI.Component, NPI.Material),
        "suppliedBy": (NPI.Material, NPI.Supplier),
        "hasProcessStep": (NPI.ManufacturingProcess, NPI.ProcessStep),
        "hasParameter": (NPI.ProcessStep, NPI.ProcessParameter),
        "hasQualityRequirement": (NPI.Product, NPI.QualityRequirement),
        "hasEngineeringChange": (NPI.Product, NPI.EngineeringChange),
        "involvesDepartment": (NPI.ManufacturingProcess, NPI.ManufacturingDepartment)
    }

    for property_name, (domain, range_) in object_properties.items():
        property_uri = NPI[property_name]

        graph.add((property_uri, RDF.type, OWL.ObjectProperty))
        graph.add((property_uri, RDFS.domain, domain))
        graph.add((property_uri, RDFS.range, range_))
        graph.add((property_uri, RDFS.label, Literal(property_name)))

    # Datatype properties describe literal values
    datatype_properties = [
        "productId",
        "productName",
        "productRevision",
        "componentId",
        "componentRevision",
        "materialId",
        "supplierId",
        "parameterValue",
        "parameterUnit",
        "lifecycleStatus"
    ]

    for property_name in datatype_properties:
        property_uri = NPI[property_name]

        graph.add((property_uri, RDF.type, OWL.DatatypeProperty))
        graph.add((property_uri, RDFS.label, Literal(property_name)))

    # SKOS terminology scheme
    scheme = NPI.NPITerminology

    graph.add((scheme, RDF.type, SKOS.ConceptScheme))
    graph.add((
        scheme,
        SKOS.prefLabel,
        Literal("NPI Manufacturing Terminology", lang="en")
    ))

    # Concepts and their alternative terms
    concepts = {
        "ComponentConcept": {
            "label": "Component",
            "alternatives": ["Part", "Product Component"]
        },
        "MaterialConcept": {
            "label": "Material",
            "alternatives": ["Raw Material", "Production Material"]
        },
        "ManufacturingOrderConcept": {
            "label": "Manufacturing Order",
            "alternatives": ["Production Order", "Work Order"]
        },
        "MaterialLotConcept": {
            "label": "Material Lot",
            "alternatives": ["Supplier Lot", "Raw Material Lot"]
        },
        "EngineeringChangeConcept": {
            "label": "Engineering Change",
            "alternatives": ["Design Change", "Product Change"]
        },
        "MoldingConcept": {
            "label": "Molding",
            "alternatives": ["Injection Molding", "Moulding"]
        },
        "AssemblyConcept": {
            "label": "Assembly",
            "alternatives": ["Component Assembly"]
        },
        "PackagingConcept": {
            "label": "Packaging",
            "alternatives": ["Product Packaging"]
        }
    }

    for concept_name, details in concepts.items():
        concept_uri = NPI[concept_name]

        graph.add((concept_uri, RDF.type, SKOS.Concept))
        graph.add((concept_uri, SKOS.inScheme, scheme))
        graph.add((
            concept_uri,
            SKOS.prefLabel,
            Literal(details["label"], lang="en")
        ))

        for alternative in details["alternatives"]:
            graph.add((
                concept_uri,
                SKOS.altLabel,
                Literal(alternative, lang="en")
            ))

    # Keep potentially related concepts distinct.
    graph.add((
        NPI.ComponentConcept,
        SKOS.related,
        NPI.ManufacturingOrderConcept
    ))

    return graph


def search_terminology(search_text: str):
    graph = build_npi_ontology()
    search_text = search_text.strip().casefold()

    results = []

    for concept in graph.subjects(RDF.type, SKOS.Concept):
        preferred = list(graph.objects(concept, SKOS.prefLabel))
        alternatives = list(graph.objects(concept, SKOS.altLabel))

        preferred_text = str(preferred[0]) if preferred else ""
        alternative_texts = [str(value) for value in alternatives]

        all_terms = [preferred_text] + alternative_texts

        matched = [
            term for term in all_terms
            if search_text in term.casefold()
        ]

        if matched:
            results.append({
                "concept_uri": str(concept),
                "preferred_label": preferred_text,
                "matched_terms": matched,
                "alternative_labels": alternative_texts
            })

    return results
