"""Registre persistant des variantes de stratégies testées (`strategy_trials`, pdf/1 §08).

Principe: chaque essai (même raté) est journalisé afin de calculer honnêtement
la correction de Bonferroni (alpha / M) et le Deflated Sharpe Ratio.
"""

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field


class StrategyTrial(BaseModel):
    """Un essai complet de backtest enregistré dans `strategy_trials`."""

    trial_id: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    strategy_name: str
    leagues: list[str]
    in_sample_seasons: list[str]
    holdout_seasons: list[str]
    params: dict[str, Any]
    n_in_sample: int
    n_holdout: int
    n_trades: int
    win_rate: float
    yield_pct: float
    profit_units: float
    brier_model: float
    brier_pinnacle_open: float
    brier_pinnacle_close: float
    bss_vs_pinnacle_open: float
    bss_vs_pinnacle_close: float
    log_loss_model: float
    log_loss_pinnacle_open: float
    clv_mean_pct: float | None = None
    clv_t_stat: float | None = None
    clv_positive_rate: float | None = None
    return_t_stat: float | None = None
    required_trades: int | None = None
    total_trials_m: int
    bonferroni_alpha: float
    passes_bonferroni: bool
    dsr_prob: float | None = None
    notes: str = ""


class TrialsLog:
    """Gestionnaire JSONL du registre `strategy_trials`."""

    def __init__(self, path: str | Path = "data/strategy_trials.jsonl") -> None:
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def load_all(self) -> list[StrategyTrial]:
        if not self.path.exists():
            return []
        trials: list[StrategyTrial] = []
        with self.path.open("r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line:
                    trials.append(StrategyTrial.model_validate(json.loads(line)))
        return trials

    def count(self) -> int:
        return len(self.load_all())

    def append(self, trial: StrategyTrial) -> None:
        with self.path.open("a", encoding="utf-8") as f:
            f.write(trial.model_dump_json() + "\n")
