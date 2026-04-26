from __future__ import annotations


def clamp_score(value: float) -> float:
    return round(max(0.0, min(100.0, value)), 2)


def risk_level(score: float) -> str:
    if score >= 90:
        return "excellent"
    if score >= 75:
        return "good"
    if score >= 60:
        return "warning"
    return "critical"


def rate_to_score(rate: float, *, inverse: bool = False) -> float:
    normalized = 1.0 - rate if inverse else rate
    return clamp_score(normalized * 100)


def weighted_average(items: list[tuple[float, float]]) -> float:
    total_weight = sum(weight for _, weight in items)
    if total_weight <= 0:
        return 0.0
    return clamp_score(sum(score * weight for score, weight in items) / total_weight)
