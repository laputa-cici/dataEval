from __future__ import annotations

from dataeval.operators.base import QualityOperator
from dataeval.operators.data_quality import CleanlinessOperator, FormatComplianceOperator, StructuralCompletenessOperator
from dataeval.operators.documentation import (
    ApplicationInstructionCompletenessOperator,
    BasicInformationCompletenessOperator,
    ConstructionProcessCompletenessOperator,
    ContentFeatureCompletenessOperator,
)
from dataeval.operators.model_application import DiversityOperator, ScaleCompletenessOperator, TimelinessOperator


def default_operators() -> list[QualityOperator]:
    return [
        BasicInformationCompletenessOperator(),
        ContentFeatureCompletenessOperator(),
        ConstructionProcessCompletenessOperator(),
        ApplicationInstructionCompletenessOperator(),
        FormatComplianceOperator(),
        StructuralCompletenessOperator(),
        CleanlinessOperator(),
        DiversityOperator(),
        ScaleCompletenessOperator(),
        TimelinessOperator(),
    ]
