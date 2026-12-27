"""Tests pour core/bayesian.py et core/scoring.py (pdf/1 §04-05)."""

import pytest

from destiny_engine.core.bayesian import BayesianEvidence, bayesian_update, beta_shrinkage
from destiny_engine.core.scoring import brier_score, brier_skill_score, calibration_curve, log_loss


def test_beta_shrinkage_pdf1_example():
    # Beta(2, 2) + 7 wins, 3 losses -> 9/14 = 64.2857%
    shrunk = beta_shrinkage(7, 3, prior_alpha=2.0, prior_beta=2.0)
    assert pytest.approx(shrunk, abs=1e-4) == 9.0 / 14.0


def test_bayesian_update_log_odds():
    ev = BayesianEvidence(name="injury_report", p_evidence_if_true=0.80, p_evidence_if_false=0.20)
    post = bayesian_update(0.50, [ev])
    assert pytest.approx(post, abs=1e-6) == 0.80


def test_scoring_metrics():
    # Tableau pdf/1 §05
    assert pytest.approx(brier_score([0.80], [1]), abs=1e-4) == 0.04
    assert pytest.approx(log_loss([0.80], [1]), abs=1e-3) == 0.223
    assert pytest.approx(brier_score([0.50, 0.50], [1, 0]), abs=1e-6) == 0.25

    bss = brier_skill_score([0.8, 0.2, 0.9, 0.1], [0.6, 0.4, 0.6, 0.4], [1, 0, 1, 0])
    assert bss > 0.0

    bins = calibration_curve([0.1, 0.15, 0.85, 0.9], [0, 0, 1, 1], n_bins=5)
    assert len(bins) >= 2
