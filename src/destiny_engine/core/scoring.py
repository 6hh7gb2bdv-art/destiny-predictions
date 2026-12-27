"""Module 05 (pdf/1) : Brier score, Log loss, Brier Skill Score et Calibration."""

import math
from dataclasses import dataclass
from typing import Sequence


@dataclass(frozen=True)
class CalibrationBin:
    """Un bin de calibration comparant probabilité prédite et fréquence réelle."""

    bin_low: float
    bin_high: float
    count: int
    mean_forecast: float
    observed_frequency: float
    calibration_error: float


def brier_score(forecasts: Sequence[float], outcomes: Sequence[int]) -> float:
    """Calcule le Brier score moyen: mean((f - o)^2)."""
    if len(forecasts) != len(outcomes) or not forecasts:
        raise ValueError("forecasts et outcomes doivent avoir la même taille non nulle.")
    total = 0.0
    for f, o in zip(forecasts, outcomes):
        if not (0.0 <= f <= 1.0):
            raise ValueError(f"Prévision invalide {f}: doit être dans [0, 1].")
        if o not in (0, 1):
            raise ValueError("Les outcomes doivent être 0 ou 1.")
        total += (f - o) ** 2
    return total / len(forecasts)


def log_loss(forecasts: Sequence[float], outcomes: Sequence[int], eps: float = 1e-15) -> float:
    """Calcule la Log loss moyenne: -mean(o*ln(f) + (1-o)*ln(1-f))."""
    if len(forecasts) != len(outcomes) or not forecasts:
        raise ValueError("forecasts et outcomes doivent avoir la même taille non nulle.")
    total = 0.0
    for f, o in zip(forecasts, outcomes):
        if not (0.0 <= f <= 1.0):
            raise ValueError(f"Prévision invalide {f}: doit être dans [0, 1].")
        if o not in (0, 1):
            raise ValueError("Les outcomes doivent être 0 ou 1.")
        f_clip = min(max(f, eps), 1.0 - eps)
        total += -(o * math.log(f_clip) + (1 - o) * math.log(1.0 - f_clip))
    return total / len(forecasts)


def brier_skill_score(
    model_forecasts: Sequence[float],
    market_prices: Sequence[float],
    outcomes: Sequence[int],
) -> float:
    """Brier Skill Score = 1 - (Brier_modèle / Brier_marché). > 0 signifie battre le marché."""
    b_model = brier_score(model_forecasts, outcomes)
    b_market = brier_score(market_prices, outcomes)
    if b_market == 0.0:
        return 0.0
    return 1.0 - (b_model / b_market)


def calibration_curve(
    forecasts: Sequence[float],
    outcomes: Sequence[int],
    n_bins: int = 10,
) -> list[CalibrationBin]:
    """Regroupe les prévisions en bins [0, 1/n, ..., 1] pour diagnostiquer la surconfiance."""
    if len(forecasts) != len(outcomes) or not forecasts:
        raise ValueError("forecasts et outcomes doivent avoir la même taille non nulle.")
    if n_bins < 2:
        raise ValueError("n_bins doit être >= 2.")
    for f, o in zip(forecasts, outcomes):
        if not (0.0 <= f <= 1.0):
            raise ValueError(f"Prévision invalide {f}: doit être dans [0, 1].")
        if o not in (0, 1):
            raise ValueError("Les outcomes doivent être 0 ou 1.")

    bins: list[CalibrationBin] = []
    step = 1.0 / n_bins
    for i in range(n_bins):
        low = i * step
        high = (i + 1) * step
        pairs = [
            (f, o)
            for f, o in zip(forecasts, outcomes)
            if (low <= f < high) or (i == n_bins - 1 and f == 1.0)
        ]
        if not pairs:
            continue
        mean_f = sum(f for f, _ in pairs) / len(pairs)
        obs_freq = sum(o for _, o in pairs) / len(pairs)
        bins.append(
            CalibrationBin(
                bin_low=low,
                bin_high=high,
                count=len(pairs),
                mean_forecast=mean_f,
                observed_frequency=obs_freq,
                calibration_error=abs(mean_f - obs_freq),
            )
        )
    return bins
