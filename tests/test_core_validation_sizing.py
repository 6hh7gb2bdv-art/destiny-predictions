"""Tests pour core/validation.py et core/sizing.py (pdf/1 §06-12)."""

import pytest

from destiny_engine.core.sizing import (
    kelly_fraction_no,
    kelly_fraction_yes,
    monte_carlo_drawdown,
    position_size,
)
from destiny_engine.core.validation import (
    compute_clv,
    deflated_sharpe_ratio,
    edge_t_test,
    favorite_longshot_bias,
    required_trades,
)


def test_kelly_examples_from_pdf1():
    # Tableau §11: p=0.48, c=0.40 -> 13.3%
    assert pytest.approx(kelly_fraction_yes(0.48, 0.40), abs=1e-3) == 0.1333
    # NO: p=0.30, c=0.40 -> 25.0%
    assert pytest.approx(kelly_fraction_no(0.30, 0.40), abs=1e-3) == 0.25
    # Kelly après frais (pdf/1 §12): p=0.48, c=0.40, fee=0.01 -> (0.48-0.41)/(1-0.41)
    assert pytest.approx(kelly_fraction_yes(0.48, 0.40, fee=0.01), abs=1e-4) == 0.07 / 0.59
    assert kelly_fraction_yes(0.41, 0.40, fee=0.01) == 0.0
    # NO après frais: p_yes=0.30, yes_price=0.40, fee=0.01 -> no_cost=0.61, p_no=0.70 -> 0.09/0.39
    assert pytest.approx(kelly_fraction_no(0.30, 0.40, fee=0.01), abs=1e-4) == 0.09 / 0.39
    # Cap par thème
    sized = position_size(
        0.95, 0.90, side="YES", kelly_multiplier=0.5, max_single_bet=0.20, theme_current_exposure=0.12, max_theme_exposure=0.15
    )
    assert pytest.approx(sized, abs=1e-6) == 0.03


def test_monte_carlo_drawdown():
    # 55% de gain à 1:1 (+1.0 / -1.0), mise 2%, 500 paris
    returns = [1.0] * 55 + [-1.0] * 45
    mc = monte_carlo_drawdown(returns, stake_fraction=0.02, n_paths=2000, n_trades=500, seed=7)
    assert mc.median_multiple > 1.5
    assert 0.05 < mc.drawdown_1in20 < 0.80


def test_validation_metrics():
    # §07: 5c edge -> ~440 trades (439)
    n = required_trades(0.05)
    assert 435 <= n <= 445

    # Regroupement par événement
    sig = edge_t_test(
        outcomes=[1, 1, 1, 1, 0, 1, 1, 1],
        entry_prices=[0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4],
        event_ids=["e1", "e1", "e2", "e3", "e4", "e5", "e6", "e7"],
        num_strategies_tested=1,
    )
    assert sig.n_trades == 8
    assert sig.n_independent_events == 7
    assert sig.t_statistic > 1.5

    clv = compute_clv([0.40, 0.50, 0.30], [0.46, 0.55, 0.34])
    assert clv.mean_clv > 0.04
    assert clv.positive_clv_rate == 1.0

    # Sharpe par observation (0.20 quotidien ~ 3.17 annualisé) sur 252 obs, 100 essais
    dsr_high = deflated_sharpe_ratio(observed_sharpe=0.25, n_observations=252, num_trials=100)
    dsr_noise = deflated_sharpe_ratio(observed_sharpe=0.05, n_observations=252, num_trials=100)
    assert dsr_high > 0.90
    assert dsr_noise < 0.10

    buckets = favorite_longshot_bias([0.05, 0.08, 0.90, 0.95], [0, 0, 1, 1])
    assert len(buckets) == 2
