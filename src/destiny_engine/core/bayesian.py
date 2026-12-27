"""Module 04 (pdf/1) : Base rate, mise à jour bayésienne en log-odds et shrinkage Beta."""

import math
from dataclasses import dataclass
from typing import Sequence


def prob_to_log_odds(prob: float) -> float:
    """Convertit une probabilité (0, 1) en log-odds ln(p / (1 - p))."""
    if not (0.0 < prob < 1.0):
        raise ValueError("prob doit être dans (0, 1).")
    return math.log(prob / (1.0 - prob))


def log_odds_to_prob(log_odds: float) -> float:
    """Convertit des log-odds en probabilité via la fonction sigmoïde."""
    if log_odds >= 0:
        z = math.exp(-log_odds)
        return 1.0 / (1.0 + z)
    z = math.exp(log_odds)
    return z / (1.0 + z)


@dataclass(frozen=True)
class BayesianEvidence:
    """Un élément de preuve avec son rapport de vraisemblance P(E|H) / P(E|~H)."""

    name: str
    p_evidence_if_true: float
    p_evidence_if_false: float

    @property
    def log_likelihood_ratio(self) -> float:
        if self.p_evidence_if_true <= 0.0 or self.p_evidence_if_false <= 0.0:
            raise ValueError("Les probabilités de vraisemblance doivent être > 0.")
        return math.log(self.p_evidence_if_true / self.p_evidence_if_false)


def bayesian_update(base_rate: float, evidences: Sequence[BayesianEvidence]) -> float:
    """Met à jour un base rate en log-odds avec une séquence de preuves indépendantes."""
    lo = prob_to_log_odds(base_rate)
    for ev in evidences:
        lo += ev.log_likelihood_ratio
    return log_odds_to_prob(lo)


def beta_shrinkage(wins: int, losses: int, prior_alpha: float = 2.0, prior_beta: float = 2.0) -> float:
    """Shrinkage bayésien Beta(alpha + wins, beta + losses) pour petits échantillons.

    Exemple pdf/1: Beta(2, 2) + 7 wins, 3 losses -> Beta(9, 5) -> moyenne 9/14 = 64.3%.
    """
    if wins < 0 or losses < 0:
        raise ValueError("wins et losses doivent être >= 0.")
    if prior_alpha <= 0 or prior_beta <= 0:
        raise ValueError("prior_alpha et prior_beta doivent être > 0.")
    return (prior_alpha + wins) / (prior_alpha + prior_beta + wins + losses)
