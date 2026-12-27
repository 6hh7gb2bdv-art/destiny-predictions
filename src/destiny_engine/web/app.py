"""Serveur FastAPI exposant le moteur statistique, ML, les connecteurs live et le dashboard web."""

import math
from dataclasses import asdict
from pathlib import Path
from typing import Any, Literal

import numpy as np
import uvicorn
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from destiny_engine.backtest.engine import HistoricalMarketSample, run_backtest
from destiny_engine.backtest.ledger import ForecastLedger, ForecastRecord
from destiny_engine.config import EngineConfig
from destiny_engine.connectors.kalshi import fetch_kalshi_markets
from destiny_engine.connectors.polymarket import fetch_polymarket_markets
from destiny_engine.connectors.sports_data import fetch_espn_scoreboard
from destiny_engine.core.bayesian import BayesianEvidence, bayesian_update, beta_shrinkage
from destiny_engine.core.edge import evaluate_trade
from destiny_engine.core.market import remove_overround
from destiny_engine.core.scoring import calibration_curve
from destiny_engine.core.sizing import (
    kelly_fraction_no,
    kelly_fraction_yes,
    position_size,
)
from destiny_engine.core.sports import evaluate_decimal_bet, evaluate_parlay, remove_vig_power
from destiny_engine.mcp_server import mcp
from destiny_engine.models.digital_option import digital_option_prob
from destiny_engine.models.game_sim import simulate_game, simulate_player_prop
from destiny_engine.models.poisson import predict_football_poisson

STATIC_DIR = Path(__file__).parent / "static"
PROJECT_ROOT = Path(__file__).resolve().parents[3]
LEDGER_PATH = PROJECT_ROOT / "data" / "forecasts.jsonl"
MCP_EXE_PATH = PROJECT_ROOT / ".venv" / "Scripts" / "destiny-mcp.exe"

app = FastAPI(title="Destiny Prediction Engine", version="0.1.0")


def _sanitize_json(value: Any) -> Any:
    """Convertit les floats inf/nan en valeurs sûres pour JSON."""
    if isinstance(value, float):
        if math.isinf(value):
            return "INF" if value > 0 else "-INF"
        if math.isnan(value):
            return None
        return value
    if isinstance(value, dict):
        return {k: _sanitize_json(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_sanitize_json(v) for v in value]
    return value


class EdgeRequest(BaseModel):
    model_prob_yes: float = Field(gt=0.0, lt=1.0)
    yes_ask: float = Field(gt=0.0, lt=1.0)
    yes_bid: float | None = Field(default=None, ge=0.0, le=1.0)
    fee: float = Field(default=0.01, ge=0.0, le=0.5)
    model_error: float = Field(default=0.03, ge=0.0, le=0.5)
    days_to_resolution: float | None = Field(default=30.0, gt=0.0)
    kelly_multiplier: float = Field(default=0.25, gt=0.0, le=1.0)
    bankroll: float = Field(default=1000.0, gt=0.0)
    theme_current_exposure: float = Field(default=0.0, ge=0.0, le=1.0)
    max_theme_exposure: float = Field(default=0.15, gt=0.0, le=1.0)
    max_single_bet: float = Field(default=0.10, gt=0.0, le=1.0)


class OverroundRequest(BaseModel):
    ask_prices: list[float] = Field(min_length=2)


class EvidenceItem(BaseModel):
    name: str
    p_if_true: float = Field(gt=0.0, lt=1.0)
    p_if_false: float = Field(gt=0.0, lt=1.0)


class BayesianRequest(BaseModel):
    base_rate: float = Field(gt=0.0, lt=1.0)
    evidences: list[EvidenceItem] = Field(default_factory=list)


class BetaRequest(BaseModel):
    wins: int = Field(ge=0)
    losses: int = Field(ge=0)
    prior_alpha: float = Field(default=2.0, gt=0.0)
    prior_beta: float = Field(default=2.0, gt=0.0)


class DigitalOptionRequest(BaseModel):
    spot: float = Field(gt=0.0)
    strike: float = Field(gt=0.0)
    annual_volatility: float = Field(default=0.50, gt=0.0)
    minutes_remaining: float = Field(default=5.0, gt=0.0)
    market_yes_price: float = Field(default=0.65, gt=0.0, lt=1.0)
    fee: float = Field(default=0.01, ge=0.0)


class GameSimRequest(BaseModel):
    home_team: str = "Lions"
    away_team: str = "Bears"
    home_mean_score: float = Field(default=27.5, ge=0.0)
    away_mean_score: float = Field(default=21.0, ge=0.0)
    home_std: float = Field(default=10.5, gt=0.0)
    away_std: float = Field(default=10.5, gt=0.0)
    correlation: float = Field(default=0.15, ge=-1.0, le=1.0)
    spread_line_home: float | None = -2.5
    total_line: float | None = 47.5
    n_simulations: int = Field(default=10_000, ge=200, le=50_000)


class PropSimRequest(BaseModel):
    player: str = "CeeDee Lamb"
    stat: str = "receiving_yards"
    line: float = 91.5
    projected_mean: float = 102.0
    projected_std: float = Field(default=22.0, gt=0.0)
    n_simulations: int = Field(default=10_000, ge=200, le=50_000)


class BacktestDemoRequest(BaseModel):
    n_markets: int = Field(default=120, ge=20, le=1000)
    edge_strength: float = Field(default=0.08, ge=0.0, le=0.25)
    holdout_fraction: float = Field(default=0.30, ge=0.0, le=0.7)
    fee: float = Field(default=0.01, ge=0.0, le=0.2)
    model_error: float = Field(default=0.03, ge=0.0, le=0.2)
    kelly_fraction: float = Field(default=0.25, gt=0.0, le=1.0)
    num_strategies_tested: int = Field(default=1, ge=1, le=1000)
    seed: int = 42


class LedgerEntryRequest(BaseModel):
    event_id: str
    theme: str = "general"
    strategy_name: str = "manual"
    side: Literal["YES", "NO"]
    model_prob_yes: float = Field(gt=0.0, lt=1.0)
    entry_price: float = Field(gt=0.0, lt=1.0)
    stake_fraction: float = Field(default=0.0, ge=0.0, le=1.0)
    fee: float = Field(default=0.01, ge=0.0)


class PoissonRequest(BaseModel):
    home_team: str = "PSG"
    away_team: str = "OM"
    lambda_home: float = Field(default=1.9, gt=0.0, le=8.0)
    lambda_away: float = Field(default=1.1, gt=0.0, le=8.0)
    rho: float = Field(default=-0.05, ge=-0.25, le=0.25)


class ValueBetRequest(BaseModel):
    model_prob: float = Field(gt=0.0, lt=1.0)
    decimal_odds: float = Field(gt=1.0)
    kelly_multiplier: float = Field(default=0.25, gt=0.0, le=1.0)
    max_stake: float = Field(default=0.05, gt=0.0, le=1.0)
    min_edge_prob: float = Field(default=0.02, ge=0.0, le=0.5)


class PowerNoVigRequest(BaseModel):
    decimal_odds_list: list[float] = Field(min_length=2)


class ParlayRequest(BaseModel):
    legs_decimal_odds: list[float] = Field(min_length=2)
    legs_model_probs: list[float] = Field(min_length=2)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "engine": "destiny-engine", "version": "0.1.0"}


@app.post("/api/edge")
def api_edge(req: EdgeRequest) -> dict[str, Any]:
    try:
        analysis = evaluate_trade(
            model_prob=req.model_prob_yes,
            yes_ask=req.yes_ask,
            yes_bid=req.yes_bid,
            fee=req.fee,
            model_error=req.model_error,
            days_to_resolution=req.days_to_resolution,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e

    yes_exec_price = (
        req.yes_ask
        if analysis.side == "YES"
        else (req.yes_bid if req.yes_bid is not None else req.yes_ask)
    )
    if analysis.side == "YES":
        full_kelly = kelly_fraction_yes(req.model_prob_yes, yes_exec_price, fee=req.fee)
        p_win = req.model_prob_yes
        eff_cost = yes_exec_price + req.fee
    elif analysis.side == "NO" and yes_exec_price > 0.0:
        full_kelly = kelly_fraction_no(req.model_prob_yes, yes_exec_price, fee=req.fee)
        p_win = 1.0 - req.model_prob_yes
        eff_cost = (1.0 - yes_exec_price) + req.fee
    else:
        full_kelly = 0.0
        p_win = 0.5
        eff_cost = 0.5

    stake_frac = (
        position_size(
            model_prob=req.model_prob_yes,
            yes_price=yes_exec_price,
            side=analysis.side,
            kelly_multiplier=req.kelly_multiplier,
            max_single_bet=req.max_single_bet,
            theme_current_exposure=req.theme_current_exposure,
            max_theme_exposure=req.max_theme_exposure,
            fee=req.fee,
        )
        if analysis.passes_gate and analysis.side in ("YES", "NO") and yes_exec_price > 0.0
        else 0.0
    )

    # Courbe de croissance logarithmique par pari (pdf/1 §12)
    growth_curve = []
    if 0.0 < eff_cost < 1.0 and full_kelly > 0.0:
        b = (1.0 - eff_cost) / eff_cost
        max_f = min(0.95, max(full_kelly * 2.3, 0.20))
        for f in np.linspace(0.0, max_f, 41):
            ff = float(f)
            g = p_win * math.log(max(1e-9, 1.0 + ff * b)) + (1.0 - p_win) * math.log(
                max(1e-9, 1.0 - ff)
            )
            growth_curve.append({"stake": round(ff, 4), "growth_pct": round(g * 100.0, 4)})

    result = asdict(analysis)
    result.update(
        {
            "full_kelly": full_kelly,
            "recommended_fraction": stake_frac,
            "recommended_amount": round(stake_frac * req.bankroll, 2),
            "friction_threshold": req.fee + analysis.half_spread + req.model_error,
            "growth_curve": growth_curve,
        }
    )
    return _sanitize_json(result)


@app.post("/api/overround")
def api_overround(req: OverroundRequest) -> dict[str, Any]:
    try:
        res = remove_overround(req.ask_prices)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    return asdict(res)


@app.post("/api/bayesian")
def api_bayesian(req: BayesianRequest) -> dict[str, Any]:
    ev_objs = [
        BayesianEvidence(
            name=e.name, p_evidence_if_true=e.p_if_true, p_evidence_if_false=e.p_if_false
        )
        for e in req.evidences
    ]
    posterior = bayesian_update(req.base_rate, ev_objs)
    steps = []
    running = req.base_rate
    for ev in ev_objs:
        running = bayesian_update(running, [ev])
        steps.append(
            {
                "name": ev.name,
                "llr": round(ev.log_likelihood_ratio, 4),
                "posterior": round(running, 4),
            }
        )
    return {"base_rate": req.base_rate, "posterior_prob": posterior, "steps": steps}


@app.post("/api/beta")
def api_beta(req: BetaRequest) -> dict[str, float]:
    total = req.wins + req.losses
    raw = (req.wins / total) if total > 0 else 0.5
    shrunk = beta_shrinkage(req.wins, req.losses, req.prior_alpha, req.prior_beta)
    return {
        "raw_win_rate": raw,
        "shrunk_win_rate": shrunk,
        "alpha_post": req.prior_alpha + req.wins,
        "beta_post": req.prior_beta + req.losses,
    }


@app.post("/api/digital-option")
def api_digital_option(req: DigitalOptionRequest) -> dict[str, Any]:
    res = digital_option_prob(req.spot, req.strike, req.annual_volatility, req.minutes_remaining)
    pct_diff = ((req.spot - req.strike) / req.strike) * 100.0
    curve = []
    for delta_pct in np.linspace(-0.30, 0.30, 49):
        s_val = req.strike * (1.0 + float(delta_pct) / 100.0)
        p_val = digital_option_prob(
            s_val, req.strike, req.annual_volatility, req.minutes_remaining
        ).prob_above_strike
        curve.append({"delta_pct": round(float(delta_pct), 4), "prob": round(p_val, 4)})

    edge_analysis = evaluate_trade(
        model_prob=min(max(res.prob_above_strike, 1e-4), 1.0 - 1e-4),
        yes_ask=req.market_yes_price,
        yes_bid=req.market_yes_price,
        fee=req.fee,
        model_error=0.02,
    )
    out = asdict(res)
    out.update(
        {
            "pct_from_strike": pct_diff,
            "market_yes_price": req.market_yes_price,
            "edge_gross": res.prob_above_strike - req.market_yes_price,
            "edge_net": edge_analysis.net_ev,
            "recommended_side": edge_analysis.side,
            "passes_gate": edge_analysis.passes_gate,
            "curve": curve,
        }
    )
    return _sanitize_json(out)


@app.post("/api/sim/game")
def api_sim_game(req: GameSimRequest) -> dict[str, Any]:
    res = simulate_game(
        home_team=req.home_team,
        away_team=req.away_team,
        home_mean_score=req.home_mean_score,
        away_mean_score=req.away_mean_score,
        home_std=req.home_std,
        away_std=req.away_std,
        correlation=req.correlation,
        spread_line_home=req.spread_line_home,
        total_line=req.total_line,
        n_simulations=req.n_simulations,
    )
    # Histogramme de la marge (home - away) pour visualisation
    rng = np.random.default_rng(42)
    cov = np.array(
        [
            [req.home_std**2, req.correlation * req.home_std * req.away_std],
            [req.correlation * req.home_std * req.away_std, req.away_std**2],
        ]
    )
    draws = np.maximum(
        0.0, rng.multivariate_normal([req.home_mean_score, req.away_mean_score], cov, size=req.n_simulations)
    )
    margins = draws[:, 0] - draws[:, 1]
    counts, edges = np.histogram(margins, bins=24)
    hist = [
        {"mid": round(float((edges[i] + edges[i + 1]) / 2.0), 1), "count": int(counts[i])}
        for i in range(len(counts))
    ]
    out = asdict(res)
    out["margin_histogram"] = hist
    return out


@app.post("/api/sim/prop")
def api_sim_prop(req: PropSimRequest) -> dict[str, Any]:
    res = simulate_player_prop(
        player=req.player,
        stat=req.stat,
        line=req.line,
        projected_mean=req.projected_mean,
        projected_std=req.projected_std,
        n_simulations=req.n_simulations,
    )
    rng = np.random.default_rng(42)
    draws = np.maximum(0.0, rng.normal(req.projected_mean, req.projected_std, size=req.n_simulations))
    counts, edges = np.histogram(draws, bins=24)
    hist = [
        {"mid": round(float((edges[i] + edges[i + 1]) / 2.0), 1), "count": int(counts[i])}
        for i in range(len(counts))
    ]
    out = asdict(res)
    out["histogram"] = hist
    return out


@app.post("/api/backtest/demo")
def api_backtest_demo(req: BacktestDemoRequest) -> dict[str, Any]:
    rng = np.random.default_rng(req.seed)
    samples: list[HistoricalMarketSample] = []
    for i in range(req.n_markets):
        true_p = float(rng.uniform(0.25, 0.80))
        outcome = int(rng.random() < true_p)
        # Marché légèrement moins précis que le modèle (bruit + biais)
        noise = float(rng.normal(0.0, 0.05))
        direction = 1.0 if i % 2 == 0 else -1.0
        market_mid = min(0.95, max(0.05, true_p - direction * req.edge_strength + noise))
        closing = min(0.97, max(0.03, true_p + float(rng.normal(0.0, 0.02))))
        samples.append(
            HistoricalMarketSample(
                market_id=f"mkt_{i:04d}",
                event_id=f"evt_{i:04d}",
                theme="crypto" if i % 2 == 0 else "sports",
                yes_bid=max(0.01, market_mid - 0.01),
                yes_ask=min(0.99, market_mid + 0.01),
                closing_yes_price=closing,
                model_prob_yes=min(0.98, max(0.02, true_p)),
                outcome=outcome,
                days_to_resolution=float(rng.choice([1.0, 3.0, 7.0, 14.0])),
            )
        )

    cfg = EngineConfig(
        default_fee=req.fee,
        default_model_error=req.model_error,
        kelly_fraction=req.kelly_fraction,
        monte_carlo_paths=2000,
    )
    rep = run_backtest(
        samples,
        config=cfg,
        num_strategies_tested=req.num_strategies_tested,
        holdout_fraction=req.holdout_fraction,
    )

    eval_slice = samples[int(len(samples) * (1.0 - req.holdout_fraction)) :]
    cal = [
        asdict(b)
        for b in calibration_curve(
            [s.model_prob_yes for s in eval_slice],
            [s.outcome for s in eval_slice],
            n_bins=6,
        )
    ]

    # Courbes percentiles Monte Carlo (pour fan chart)
    fan_steps = []
    if rep.monte_carlo is not None:
        horizon = max(10, min(100, rep.n_trades_taken))
        avg_edge = rep.significance.mean_edge if rep.significance else 0.04
        sim_rng = np.random.default_rng(req.seed + 7)
        win_p = min(0.85, max(0.25, rep.win_rate))
        avg_stake = min(0.05, max(0.01, cfg.kelly_fraction * 0.12))
        paths = np.ones((500, horizon + 1))
        for t in range(1, horizon + 1):
            wins = sim_rng.random(500) < win_p
            ret = np.where(wins, max(0.2, 1.0 + avg_edge), -1.0)
            paths[:, t] = paths[:, t - 1] * np.maximum(0.05, 1.0 + avg_stake * ret)
        for t in range(0, horizon + 1, max(1, horizon // 25)):
            col = paths[:, t]
            fan_steps.append(
                {
                    "trade": t,
                    "p5": round(float(np.percentile(col, 5)), 3),
                    "p25": round(float(np.percentile(col, 25)), 3),
                    "p50": round(float(np.percentile(col, 50)), 3),
                    "p75": round(float(np.percentile(col, 75)), 3),
                    "p95": round(float(np.percentile(col, 95)), 3),
                }
            )

    return _sanitize_json(
        {
            "report": asdict(rep),
            "calibration": cal,
            "mc_fan": fan_steps,
        }
    )


@app.get("/api/live/kalshi")
def api_live_kalshi(limit: int = Query(default=12, ge=1, le=50)) -> dict[str, Any]:
    try:
        quotes = fetch_kalshi_markets(limit=limit)
        return {"source": "kalshi", "status": "ok", "items": [q.model_dump(mode="json") for q in quotes]}
    except Exception as e:
        return {"source": "kalshi", "status": "error", "error": f"{type(e).__name__}: {e}", "items": []}


@app.get("/api/live/polymarket")
def api_live_polymarket(limit: int = Query(default=10, ge=1, le=30)) -> dict[str, Any]:
    try:
        quotes = fetch_polymarket_markets(limit=limit)
        return {"source": "polymarket", "status": "ok", "items": [q.model_dump(mode="json") for q in quotes]}
    except Exception as e:
        return {
            "source": "polymarket",
            "status": "error",
            "error": f"{type(e).__name__}: {e}",
            "items": [],
        }


@app.get("/api/live/espn")
def api_live_espn(league: str = Query(default="nba")) -> dict[str, Any]:
    try:
        events = fetch_espn_scoreboard(league=league)
        return {
            "source": "espn",
            "league": league.upper(),
            "status": "ok",
            "items": [e.model_dump(mode="json") for e in events],
        }
    except Exception as e:
        return {
            "source": "espn",
            "league": league.upper(),
            "status": "error",
            "error": f"{type(e).__name__}: {e}",
            "items": [],
        }


@app.post("/api/sports/poisson")
def api_sports_poisson(req: PoissonRequest) -> dict[str, Any]:
    return asdict(
        predict_football_poisson(
            req.home_team, req.away_team, req.lambda_home, req.lambda_away, rho=req.rho
        )
    )


@app.post("/api/sports/value-bet")
def api_sports_value_bet(req: ValueBetRequest) -> dict[str, Any]:
    return asdict(
        evaluate_decimal_bet(
            req.model_prob,
            req.decimal_odds,
            kelly_multiplier=req.kelly_multiplier,
            max_stake=req.max_stake,
            min_edge_prob=req.min_edge_prob,
        )
    )


@app.post("/api/sports/power-novig")
def api_sports_power_novig(req: PowerNoVigRequest) -> dict[str, Any]:
    probs = remove_vig_power(req.decimal_odds_list)
    return {
        "fair_probs": probs,
        "fair_decimal_odds": [1.0 / p for p in probs],
        "vig_pct": (sum(1.0 / o for o in req.decimal_odds_list) - 1.0) * 100.0,
    }


@app.post("/api/sports/parlay")
def api_sports_parlay(req: ParlayRequest) -> dict[str, Any]:
    return _sanitize_json(asdict(evaluate_parlay(req.legs_decimal_odds, req.legs_model_probs)))


@app.get("/api/backtest/report")
def api_backtest_report() -> dict[str, Any]:
    import json

    p = PROJECT_ROOT / "data" / "backtest_report.json"
    if not p.exists():
        p = PROJECT_ROOT / "docs" / "data" / "backtest_report.json"
    if not p.exists():
        return {"status": "empty", "message": "Aucun backtest football exécuté pour l'instant."}
    return json.loads(p.read_text(encoding="utf-8"))


@app.get("/api/backtest/trials")
def api_backtest_trials() -> dict[str, Any]:
    from destiny_engine.backtest.trials_log import TrialsLog

    tlog = TrialsLog(PROJECT_ROOT / "data" / "strategy_trials.jsonl")
    return {"total_trials_m": tlog.count(), "items": [t.model_dump(mode="json") for t in reversed(tlog.load_all())]}


@app.get("/api/ledger")
def api_ledger_list() -> dict[str, Any]:
    ledger = ForecastLedger(LEDGER_PATH)
    items = ledger.load_all()
    return {"path": str(LEDGER_PATH), "items": [i.model_dump(mode="json") for i in reversed(items)]}


@app.post("/api/ledger")
def api_ledger_add(req: LedgerEntryRequest) -> dict[str, Any]:
    ledger = ForecastLedger(LEDGER_PATH)
    existing = ledger.load_all()
    rec = ForecastRecord(
        trade_id=f"trd_{len(existing) + 1:04d}",
        event_id=req.event_id,
        theme=req.theme,
        strategy_name=req.strategy_name,
        side=req.side,
        model_prob_yes=req.model_prob_yes,
        entry_price=req.entry_price,
        stake_fraction=req.stake_fraction,
        fee=req.fee,
    )
    ledger.append(rec)
    return {"status": "saved", "record": rec.model_dump(mode="json")}


@app.get("/api/mcp/info")
async def api_mcp_info() -> dict[str, Any]:
    tools = await mcp.list_tools()
    return {
        "command": str(MCP_EXE_PATH),
        "config_json": {
            "mcpServers": {
                "destiny-engine": {
                    "command": str(MCP_EXE_PATH),
                }
            }
        },
        "tools": [{"name": t.name, "description": (t.description or "").strip()} for t in tools],
    }


@app.get("/")
def serve_index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


def run_server(host: str = "127.0.0.1", port: int = 8000) -> None:
    """Lance le dashboard web Destiny Prediction Engine."""
    uvicorn.run(app, host=host, port=port, log_level="info")


if __name__ == "__main__":
    run_server()
