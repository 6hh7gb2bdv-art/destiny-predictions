"""Tests des modules paris sportifs : Poisson/Dixon-Coles, Value Bet décimal, Power no-vig, Combiné."""

import pytest

from destiny_engine.connectors.sports_data import _american_str_to_decimal, fetch_espn_scoreboard
from destiny_engine.core.sports import (
    decimal_clv,
    evaluate_decimal_bet,
    evaluate_parlay,
    remove_vig_power,
)
from destiny_engine.models.poisson import predict_football_poisson


def test_poisson_football_probabilities():
    res = predict_football_poisson("PSG", "Marseille", lambda_home=1.95, lambda_away=1.10)
    assert pytest.approx(res.prob_home + res.prob_draw + res.prob_away, abs=1e-4) == 1.0
    assert res.prob_home > res.prob_away
    assert 0.45 < res.prob_over_25 < 0.70
    assert 0.40 < res.prob_btts_yes < 0.70
    assert len(res.score_matrix) == 6
    assert len(res.top_scores) == 6


def test_decimal_value_bet_and_clv():
    vb = evaluate_decimal_bet(model_prob=0.54, decimal_odds=2.10, kelly_multiplier=0.25)
    assert vb.is_value
    assert pytest.approx(vb.ev_pct, abs=1e-3) == 0.134
    assert pytest.approx(vb.fair_odds, abs=1e-2) == 1.85
    assert vb.recommended_stake > 0.0

    no_vb = evaluate_decimal_bet(model_prob=0.45, decimal_odds=2.00)
    assert not no_vb.is_value
    assert no_vb.recommended_stake == 0.0

    assert pytest.approx(decimal_clv(2.10, 1.95), abs=1e-3) == 0.0769


def test_remove_vig_power_and_parlay():
    probs = remove_vig_power([2.10, 3.40, 3.60])
    assert pytest.approx(sum(probs), abs=1e-5) == 1.0
    # Power retire davantage de vig sur les outsiders (3.60) que proportionnel
    raw_sum = sum(1 / o for o in [2.10, 3.40, 3.60])
    prop_longshot = (1 / 3.60) / raw_sum
    assert probs[2] < prop_longshot

    par = evaluate_parlay([1.85, 2.10], [0.57, 0.50])
    assert pytest.approx(par.combined_decimal_odds, abs=1e-3) == 3.885
    assert par.is_value


def test_american_str_conversion_and_espn_ligue1():
    assert _american_str_to_decimal("+150") == 2.5
    assert _american_str_to_decimal("-200") == 1.5
    assert _american_str_to_decimal("EVEN") == 2.0
    assert _american_str_to_decimal(None) is None

    events = fetch_espn_scoreboard("ligue1")
    assert isinstance(events, list)
