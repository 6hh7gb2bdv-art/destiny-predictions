"""Moteur de backtest complet (pdf/1 §16 : Price -> Prob -> Edge -> Evidence -> Size)."""

from collections import defaultdict
from dataclasses import dataclass
from typing import Sequence

from pydantic import BaseModel, Field

from destiny_engine.config import EngineConfig
from destiny_engine.core.edge import evaluate_trade
from destiny_engine.core.scoring import brier_score, brier_skill_score, calibration_curve, log_loss
from destiny_engine.core.sizing import MonteCarloSummary, monte_carlo_drawdown, position_size
from destiny_engine.core.validation import (
    CLVReport,
    EdgeSignificance,
    compute_clv,
    deflated_sharpe_ratio,
    edge_t_test,
)


class HistoricalMarketSample(BaseModel):
    """Un marché résolu utilisé pour backtester une stratégie."""

    market_id: str
    event_id: str
    theme: str = "general"
    yes_bid: float = Field(gt=0.0, lt=1.0)
    yes_ask: float = Field(gt=0.0, lt=1.0)
    closing_yes_price: float | None = Field(default=None, gt=0.0, lt=1.0)
    model_prob_yes: float = Field(gt=0.0, lt=1.0)
    outcome: int = Field(ge=0, le=1)
    days_to_resolution: float = Field(default=1.0, gt=0.0)


@dataclass(frozen=True)
class BacktestReport:
    """Rapport complet de validation statistique et de risque d'une stratégie."""

    n_markets_total: int
    n_trades_taken: int
    final_bankroll_multiple: float
    win_rate: float
    model_brier: float
    market_brier: float
    brier_skill_score: float
    model_log_loss: float
    significance: EdgeSignificance | None
    clv_report: CLVReport | None
    monte_carlo: MonteCarloSummary | None
    deflated_sharpe_prob: float | None
    calibration_bins_count: int


def run_backtest(
    samples: Sequence[HistoricalMarketSample],
    config: EngineConfig | None = None,
    num_strategies_tested: int = 1,
    holdout_fraction: float = 0.0,
) -> BacktestReport:
    """Exécute la boucle en 5 étapes de pdf/1 §16 sur des marchés historiques.

    Si `holdout_fraction > 0`, n'évalue que sur la tranche finale out-of-sample.
    """
    if not samples:
        raise ValueError("samples ne peut pas être vide.")

    cfg = config or EngineConfig()
    if holdout_fraction > 0.0:
        split_idx = int(len(samples) * (1.0 - holdout_fraction))
        eval_samples = list(samples[split_idx:])
    else:
        eval_samples = list(samples)

    if not eval_samples:
        raise ValueError("La tranche d'évaluation est vide.")

    bankroll = 1.0
    event_exposure: dict[str, float] = defaultdict(float)

    taken_outcomes: list[int] = []
    taken_entry_prices: list[float] = []
    taken_event_ids: list[str] = []
    taken_trade_returns: list[float] = []
    taken_stakes: list[float] = []
    clv_entries: list[float] = []
    clv_closings: list[float] = []
    clv_sides: list[str] = []
    wins = 0

    all_model_probs = [s.model_prob_yes for s in eval_samples]
    all_market_mids = [(s.yes_bid + s.yes_ask) / 2.0 for s in eval_samples]
    all_outcomes = [s.outcome for s in eval_samples]

    for s in eval_samples:
        analysis = evaluate_trade(
            model_prob=s.model_prob_yes,
            yes_ask=s.yes_ask,
            yes_bid=s.yes_bid,
            fee=cfg.default_fee,
            model_error=cfg.default_model_error,
            days_to_resolution=s.days_to_resolution,
        )
        if not analysis.passes_gate or analysis.side == "NONE":
            continue

        stake = position_size(
            model_prob=s.model_prob_yes,
            yes_price=s.yes_ask if analysis.side == "YES" else s.yes_bid,
            side=analysis.side,
            kelly_multiplier=cfg.kelly_fraction,
            max_single_bet=cfg.max_single_bet,
            theme_current_exposure=event_exposure[s.event_id],
            max_theme_exposure=cfg.max_theme_exposure,
            fee=cfg.default_fee,
        )
        if stake <= 0.0:
            continue

        entry = analysis.market_price
        total_cost = entry + cfg.default_fee
        # Rendement par dollar risqué (entry + fee) sur contrat binaire:
        # Gain si gagné = (1 - entry - fee) / (entry + fee) ; Perte si perdu = -1.0
        won = (s.outcome == 1 and analysis.side == "YES") or (
            s.outcome == 0 and analysis.side == "NO"
        )
        if won:
            wins += 1
            ret_on_stake = max(-1.0, (1.0 - total_cost) / total_cost)
        else:
            ret_on_stake = -1.0

        bankroll *= max(1e-6, 1.0 + stake * ret_on_stake)
        event_exposure[s.event_id] += stake
        taken_stakes.append(stake)
        taken_trade_returns.append(ret_on_stake)
        taken_outcomes.append(1 if won else 0)
        taken_entry_prices.append(entry)
        taken_event_ids.append(s.event_id)

        if s.closing_yes_price is not None:
            clv_entries.append(entry)
            clo = s.closing_yes_price if analysis.side == "YES" else (1.0 - s.closing_yes_price)
            clv_closings.append(clo)
            clv_sides.append("YES")  # déjà normalisé dans le sens du contrat acheté

    n_taken = len(taken_outcomes)
    sig = (
        edge_t_test(
            outcomes=taken_outcomes,
            entry_prices=taken_entry_prices,
            event_ids=taken_event_ids,
            num_strategies_tested=num_strategies_tested,
        )
        if n_taken >= 2
        else None
    )
    clv_rep = (
        compute_clv(clv_entries, clv_closings, clv_sides) if len(clv_entries) >= 2 else None
    )
    avg_stake = (sum(taken_stakes) / len(taken_stakes)) if taken_stakes else 0.02
    mc = (
        monte_carlo_drawdown(
            taken_trade_returns,
            stake_fraction=max(1e-4, min(1.0, avg_stake)),
            n_paths=cfg.monte_carlo_paths,
        )
        if n_taken >= 2
        else None
    )

    dsr_prob = None
    if sig is not None and sig.std_edge > 0 and n_taken >= 5:
        obs_sharpe = sig.mean_edge / sig.std_edge
        dsr_prob = deflated_sharpe_ratio(obs_sharpe, n_taken, num_strategies_tested)

    cal_bins = calibration_curve(all_model_probs, all_outcomes)

    return BacktestReport(
        n_markets_total=len(eval_samples),
        n_trades_taken=n_taken,
        final_bankroll_multiple=bankroll,
        win_rate=(wins / n_taken) if n_taken > 0 else 0.0,
        model_brier=brier_score(all_model_probs, all_outcomes),
        market_brier=brier_score(all_market_mids, all_outcomes),
        brier_skill_score=brier_skill_score(all_model_probs, all_market_mids, all_outcomes),
        model_log_loss=log_loss(all_model_probs, all_outcomes),
        significance=sig,
        clv_report=clv_rep,
        monte_carlo=mc,
        deflated_sharpe_prob=dsr_prob,
        calibration_bins_count=len(cal_bins),
    )
