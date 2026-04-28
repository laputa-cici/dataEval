from __future__ import annotations

from dataeval.operators.base import QualityOperator
from dataeval.operators.data_quality import (
    AnnotationComplianceOperator,
    AuthenticityTraceabilityOperator,
    CleanlinessOperator,
    ContentConsistencyOperator,
    FieldCompletenessOperator,
    FormatComplianceOperator,
    SafetyComplianceOperator,
    SchemaTypeComplianceOperator,
    StructuralCompletenessOperator,
    TextNoiseOperator,
    TypeConsistencyOperator,
)
from dataeval.operators.documentation import (
    ApplicationInstructionCompletenessOperator,
    BasicInformationCompletenessOperator,
    ConstructionProcessCompletenessOperator,
    ContentFeatureCompletenessOperator,
)
from dataeval.operators.model_application import (
    AnnotationAccuracyProxyOperator,
    DiversityOperator,
    ModelAdaptationProxyOperator,
    ScaleCompletenessOperator,
    TimelinessOperator,
)


def default_operators() -> list[QualityOperator]:
    return [
        BasicInformationCompletenessOperator(),
        ContentFeatureCompletenessOperator(),
        ConstructionProcessCompletenessOperator(),
        ApplicationInstructionCompletenessOperator(),
        FormatComplianceOperator(),
        SchemaTypeComplianceOperator(),
        SafetyComplianceOperator(),
        AnnotationComplianceOperator(),
        StructuralCompletenessOperator(),
        FieldCompletenessOperator(),
        AuthenticityTraceabilityOperator(),
        ContentConsistencyOperator(),
        TypeConsistencyOperator(),
        CleanlinessOperator(),
        TextNoiseOperator(),
        DiversityOperator(),
        ScaleCompletenessOperator(),
        TimelinessOperator(),
        AnnotationAccuracyProxyOperator(),
        ModelAdaptationProxyOperator(),
    ]
