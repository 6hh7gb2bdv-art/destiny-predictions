"""Tests pour models/ et backtest/ (pdf/1 §15-16 & pdf/2 §03)."""

import numpy as np
import pytest

from destiny_engine.backtest.engine import HistoricalMarketSample, run_backtest
from destiny_engine.backtest.ledger import ForecastLedger, ForecastRecord
from destiny_engine.models.digital_option import digital_option_prob
from destiny_engine.models.game_sim import simulate_game, simulate_player_prop
from destiny_engine.models.tabular import TabularProjectionModel


def test_digital_option_pdf1_example():
    # §15: sigma=50%, 5 min restantes, BTC +0.10% au-dessus de K -> d2 ~ 0.65, P ~ 0.74
    res = digital_option_prob(spot=100.10, strike=100.0, annual_volatility=0.50, minutes_remaining=5.0)
    assert pytest.approx(res.d2, abs=0.02) == 0.65
    assert pytest.approx(res.prob_above_strike, abs=0.02) == 0.74


def test_tabular_model_classification_and_regression():
    rng = np.random.default_rng(0)
    X = rng.normal(size=(120, 4))
    y_cls = (X[:, 0] + 0.5 * X[:, 1] > 0).astype(int)
    clf = TabularProjectionModel(task="classification", backend="sklearn").fit(X, y_cls)
    preds = clf.predict(X[:10])
    assert preds.shape == (10,)
    assert np.all((preds >= 0.0) & (preds <= 1.0))

    y_reg = 20.0 + 3.0 * X[:, 0]
    reg = TabularProjectionModel(task="regression", backend="sklearn").fit(X, y_reg)
    rpreds = reg.predict(X[:5])
    assert rpreds.shape == (5,)


def test_game_and_prop_simulation():
    g = simulate_game("Lions", "Bears", 27.5, 21.0, spread_line_home=-2.5, total_line=47.5, n_simulations=5000)
    assert g.home_win_prob > 0.60
    assert g.cover_prob_home is not None
    assert g.over_prob is not None

    p = simulate_player_prop("CeeDee Lamb", "receiving_yards", line=91.5, projected_mean=102.0, projected_std=22.0)
    assert p.prob_over > 0.60

    with pytest.raises(ValueError):
        simulate_game("A", "B", 24.0, 20.0, correlation=1.5)


def test_backtest_and_ledger(tmp_path):
    rng = np.random.default_rng(123)
    samples = []
    for i in range(60):
        true_p = float(rng.uniform(0.55, 0.75))
        outcome = int(rng.random() < true_p)
        market_mid = max(0.05, min(0.95, true_p - 0.10))
        samples.append(
            HistoricalMarketSample(
                market_id=f"m_{i}",
                event_id=f"ev_{i}",
                theme="crypto" if i % 2 == 0 else "sports",
                yes_bid=market_mid - 0.01,
                yes_ask=market_mid + 0.01,
                closing_yes_price=true_p,
                model_prob_yes=true_p,
                outcome=outcome,
                days_to_resolution=1.0,
            )
        )

    rep = run_backtest(samples, holdout_fraction=0.3)
    assert rep.n_markets_total == 18
    assert rep.n_trades_taken > 0
    assert rep.brier_skill_score > 0.0
    assert rep.clv_report is not None and rep.clv_report.mean_clv > 0.0

    ledger = ForecastLedger(tmp_path / "forecasts.jsonl")
    ledger.append(
        ForecastRecord(
            trade_id="t1",
            event_id="ev_1",
            strategy_name="test_strat",
            side="YES",
            model_prob_yes=0.65,
            entry_price=0.50,
            outcome=1,
            stake_fraction=0.05,
        )
    )
    loaded = ledger.load_all()
    assert len(loaded) == 1
    assert loaded[0].trade_id == "t1"


def test_backtest_caps_correlated_event_exposure():
    from destiny_engine.config import EngineConfig

    # 5 marchés sur le MÊME event_id : exposition cumulée plafonnée à max_theme_exposure=0.15
    same_event_samples = [
        HistoricalMarketSample(
            market_id=f"m_{i}",
            event_id="election_2028",
            theme="politics",
            yes_bid=0.39,
            yes_ask=0.40,
            model_prob_yes=0.70,
            outcome=1,
        )
        for i in range(5)
    ]
    cfg = EngineConfig(max_single_bet=0.10, max_theme_exposure=0.15, kelly_fraction=0.5, default_fee=0.01)
    rep = run_backtest(same_event_samples, config=cfg)
    # 1er pari capped à 0.10, 2e pari capped au budget restant 0.05, 3e-5e bloqués (budget 0)
    assert rep.n_trades_taken == 2


def test_kalshi_v2_dollars_parser():
    from destiny_engine.connectors.kalshi import _parse_kalshi_price

    assert _parse_kalshi_price({"yes_bid_dollars": "0.4200"}, "yes_bid_dollars", "yes_bid") == pytest.approx(0.42)
    assert _parse_kalshi_price({"yes_bid": 35}, "yes_bid_dollars", "yes_bid") == pytest.approx(0.35)
    assert _parse_kalshi_price({}, "yes_bid_dollars", "yes_bid") is None
