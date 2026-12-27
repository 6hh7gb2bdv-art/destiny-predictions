"""Tests pour le serveur MCP FastMCP (sans appels réseau externes)."""

from destiny_engine.mcp_server import (
    analyze_market_edge,
    compute_beta_shrinkage,
    price_crypto_digital_option,
    remove_market_overround,
    run_player_prop_simulation,
    run_sports_game_simulation,
    simulate_bankroll_drawdown,
    update_bayesian_probability,
)


def test_mcp_tools_local():
    ov = remove_market_overround([0.40, 0.35, 0.30])
    assert ov["raw_sum"] == 1.05

    edge_res = analyze_market_edge(model_prob_yes=0.60, yes_ask=0.45, yes_bid=0.43)
    assert edge_res["passes_gate"] is True
    assert edge_res["recommended_bankroll_share"] > 0.0

    bayes = update_bayesian_probability(0.50, [{"name": "news", "p_if_true": 0.8, "p_if_false": 0.2}])
    assert abs(bayes["posterior_prob"] - 0.8) < 1e-6

    beta = compute_beta_shrinkage(7, 3)
    assert abs(beta["shrunk_win_rate"] - 9 / 14) < 1e-4

    opt = price_crypto_digital_option(100.10, 100.0, 0.50, 5.0)
    assert 0.70 < opt["prob_above_strike"] < 0.78

    sim = run_sports_game_simulation("A", "B", 24.0, 20.0, n_simulations=1000)
    assert sim["home_win_prob"] > 0.5

    prop = run_player_prop_simulation("Player", "pts", 20.5, 25.0, 5.0, n_simulations=1000)
    assert prop["prob_over"] > 0.7

    mc = simulate_bankroll_drawdown([1.0, -1.0, 1.0, 1.0], stake_fraction=0.02, n_paths=500)
    assert mc["n_paths"] == 500
