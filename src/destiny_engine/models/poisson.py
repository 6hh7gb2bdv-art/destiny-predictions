"""Modèle de prédiction Football (Soccer) par loi de Poisson bivariée / indépendante (pdf/2 §03)."""

import math
from dataclasses import dataclass

from scipy.stats import poisson


@dataclass(frozen=True)
class PoissonMatchResult:
    """Probabilités exactes et cotes justes (no-vig) pour un match de football."""

    home_team: str
    away_team: str
    lambda_home: float
    lambda_away: float
    prob_home: float
    prob_draw: float
    prob_away: float
    prob_over_15: float
    prob_over_25: float
    prob_over_35: float
    prob_btts_yes: float
    prob_dnb_home: float
    prob_dnb_away: float
    fair_odds_home: float
    fair_odds_draw: float
    fair_odds_away: float
    fair_odds_over_25: float
    fair_odds_under_25: float
    fair_odds_btts_yes: float
    score_matrix: list[list[float]]  # [home_goals][away_goals] pour 0..max_goals
    top_scores: list[dict[str, float | str]]


def _safe_fair_odd(p: float) -> float:
    return (1.0 / p) if p > 1e-6 else 999.0


def predict_football_poisson(
    home_team: str,
    away_team: str,
    lambda_home: float,
    lambda_away: float,
    max_goals: int = 8,
    rho: float = -0.05,
) -> PoissonMatchResult:
    """Calcule la distribution exacte des scores avec ajustement Dixon-Coles léger (optionnel).

    `rho` corrige légèrement les scores faibles (0-0, 1-0, 0-1, 1-1). `rho=0` donne Poisson pur.
    """
    if lambda_home <= 0 or lambda_away <= 0:
        raise ValueError("lambda_home et lambda_away doivent être > 0.")
    if max_goals < 5:
        raise ValueError("max_goals doit être >= 5.")

    matrix: list[list[float]] = []
    total_mass = 0.0
    for hg in range(max_goals + 1):
        row: list[float] = []
        ph = float(poisson.pmf(hg, lambda_home))
        for ag in range(max_goals + 1):
            pa = float(poisson.pmf(ag, lambda_away))
            p = ph * pa
            # Ajustement Dixon-Coles (tau) pour les scores bas
            if rho != 0.0:
                if hg == 0 and ag == 0:
                    p *= max(0.0, 1.0 - lambda_home * lambda_away * rho)
                elif hg == 0 and ag == 1:
                    p *= max(0.0, 1.0 + lambda_home * rho)
                elif hg == 1 and ag == 0:
                    p *= max(0.0, 1.0 + lambda_away * rho)
                elif hg == 1 and ag == 1:
                    p *= max(0.0, 1.0 - rho)
            row.append(p)
            total_mass += p
        matrix.append(row)

    # Normalisation pour que la somme fasse exactement 1.0
    for hg in range(max_goals + 1):
        for ag in range(max_goals + 1):
            matrix[hg][ag] /= total_mass

    p_home = p_draw = p_away = 0.0
    p_o15 = p_o25 = p_o35 = p_btts = 0.0
    score_items: list[tuple[str, float]] = []

    for hg in range(max_goals + 1):
        for ag in range(max_goals + 1):
            p = matrix[hg][ag]
            if hg > ag:
                p_home += p
            elif hg == ag:
                p_draw += p
            else:
                p_away += p
            tot = hg + ag
            if tot >= 2:
                p_o15 += p
            if tot >= 3:
                p_o25 += p
            if tot >= 4:
                p_o35 += p
            if hg >= 1 and ag >= 1:
                p_btts += p
            score_items.append((f"{hg}-{ag}", p))

    score_items.sort(key=lambda x: x[1], reverse=True)
    non_draw = p_home + p_away
    p_dnb_home = p_home / non_draw if non_draw > 0 else 0.5
    p_dnb_away = p_away / non_draw if non_draw > 0 else 0.5

    heatmap = [[round(matrix[h][a], 5) for a in range(6)] for h in range(6)]
    top_scores = [{"score": s, "prob": round(p, 4)} for s, p in score_items[:6]]

    return PoissonMatchResult(
        home_team=home_team,
        away_team=away_team,
        lambda_home=lambda_home,
        lambda_away=lambda_away,
        prob_home=p_home,
        prob_draw=p_draw,
        prob_away=p_away,
        prob_over_15=p_o15,
        prob_over_25=p_o25,
        prob_over_35=p_o35,
        prob_btts_yes=p_btts,
        prob_dnb_home=p_dnb_home,
        prob_dnb_away=p_dnb_away,
        fair_odds_home=_safe_fair_odd(p_home),
        fair_odds_draw=_safe_fair_odd(p_draw),
        fair_odds_away=_safe_fair_odd(p_away),
        fair_odds_over_25=_safe_fair_odd(p_o25),
        fair_odds_under_25=_safe_fair_odd(1.0 - p_o25),
        fair_odds_btts_yes=_safe_fair_odd(p_btts),
        score_matrix=heatmap,
        top_scores=top_scores,
    )
