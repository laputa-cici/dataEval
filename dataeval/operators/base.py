from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from dataeval.core.models import DatasetManifest, OperatorResult


class QualityOperator(ABC):
    metric_id: str
    metric_name: str
    dimension: str

    @abstractmethod
    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        raise NotImplementedError
