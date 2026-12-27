"""Tests pour core/market.py et core/edge.py (pdf/1 §01-03, §13)."""

import pytest

from destiny_engine.core.edge import annualized_return, compute_ev, evaluate_trade
from destiny_engine.core.market import (
    american_to_prob,
    decimal_to_prob,
    effective_price,
    prob_to_american,
    prob_to_decimal,
    remove_overround,
)


def test_overround_example_from_pdf1():
    res = remove_overround([0.40, 0.35, 0.30])
    assert pytest.approx(res.raw_sum, rel=1e-6) == 1.05
    assert pytest.approx(res.overround, rel=1e-6) == 0.05
    assert pytest.approx(res.fair_probabilities[0], abs=1e-3) == 0.381
    assert not res.is_arbitrage


def test_arbitrage_detection():
    res = remove_overround([0.30, 0.33, 0.32])
    assert res.is_arbitrage
    assert pytest.approx(res.arbitrage_gross_profit, abs=1e-6) == 0.05


def test_odds_conversions():
    assert pytest.approx(american_to_prob(-110), abs=1e-4) == 0.5238
    assert pytest.approx(american_to_prob(150), abs=1e-4) == 0.40
    assert pytest.approx(decimal_to_prob(2.5), abs=1e-6) == 0.40
    assert pytest.approx(prob_to_american(0.5), abs=1e-6) == -100.0
    assert pytest.approx(prob_to_decimal(0.25), abs=1e-6) == 4.0


def test_effective_price():
    assert effective_price("BUY", 0.38, 0.40) == 0.40
    assert effective_price("SELL", 0.38, 0.40) == 0.38


def test_edge_gate_and_annualized_return():
    # Edge 8c > fee 1c + half_spread 1c + model_error 5c = 7c -> passe
    ok = evaluate_trade(
        model_prob=0.48, yes_ask=0.40, yes_bid=0.38, fee=0.01, model_error=0.05, days_to_resolution=30
    )
    assert ok.side == "YES"
    assert ok.passes_gate
    assert ok.annualized_return is not None and ok.annualized_return > 1.0

    # Edge 2c <= 7c -> rejeté
    noise = evaluate_trade(model_prob=0.48, yes_ask=0.46, yes_bid=0.44, fee=0.01, model_error=0.05)
    assert not noise.passes_gate

    # Exemple pdf/1 §13: 3.2% en 30j vs 300j
    r_30 = annualized_return(0.032, 30)
    r_300 = annualized_return(0.032, 300)
    assert pytest.approx(r_30, abs=0.02) == 0.467
    assert pytest.approx(r_300, abs=0.01) == 0.039
    assert compute_ev(0.48, 0.40, "YES", fee=0.01) == pytest.approx(0.07)

    # Protection OverflowError sur marchés très court terme (ex: 15 min)
    assert annualized_return(0.15, 0.01) == float("inf")

    # Validation bid=0.0 autorisé, bid < 0 interdit
    bid_zero = evaluate_trade(model_prob=0.60, yes_ask=0.50, yes_bid=0.0, fee=0.01, model_error=0.02)
    assert bid_zero.side == "YES"
    with pytest.raises(ValueError):
        evaluate_trade(model_prob=0.60, yes_ask=0.50, yes_bid=-0.1)
