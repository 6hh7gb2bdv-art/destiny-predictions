"""Tests des routes FastAPI du dashboard web."""

from fastapi.testclient import TestClient

from destiny_engine.web.app import app

client = TestClient(app)


def test_health_and_index():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    idx = client.get("/")
    assert idx.status_code == 200
    assert "Destiny Sports" in idx.text


def test_edge_endpoint_and_intraday_overflow():
    r = client.post(
        "/api/edge",
        json={
            "model_prob_yes": 0.58,
            "yes_ask": 0.48,
            "yes_bid": 0.46,
            "fee": 0.01,
            "model_error": 0.03,
            "days_to_resolution": 30,
            "kelly_multiplier": 0.25,
            "bankroll": 1000,
        },
    )
    assert r.status_code == 200
    data = r.json()
    assert data["passes_gate"] is True
    assert len(data["growth_curve"]) > 10

    r_short = client.post(
        "/api/edge",
        json={
            "model_prob_yes": 0.65,
            "yes_ask": 0.50,
            "days_to_resolution": 0.01,
        },
    )
    assert r_short.status_code == 200
    assert r_short.json()["annualized_return"] == "INF"


def test_other_api_endpoints():
    assert client.post("/api/overround", json={"ask_prices": [0.40, 0.35, 0.30]}).status_code == 200
    assert (
        client.post(
            "/api/bayesian",
            json={
                "base_rate": 0.40,
                "evidences": [{"name": "test", "p_if_true": 0.7, "p_if_false": 0.3}],
            },
        ).status_code
        == 200
    )
    assert client.post("/api/beta", json={"wins": 7, "losses": 3}).status_code == 200
    assert (
        client.post(
            "/api/digital-option",
            json={"spot": 95095, "strike": 95000, "annual_volatility": 0.5, "minutes_remaining": 5},
        ).status_code
        == 200
    )
    assert client.post("/api/sim/game", json={}).status_code == 200
    assert client.post("/api/sim/prop", json={}).status_code == 200
    assert client.post("/api/backtest/demo", json={"n_markets": 80}).status_code == 200
    assert client.get("/api/mcp/info").status_code == 200
