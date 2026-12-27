"""Journal de prévisions et de trades (pdf/1 §05, §08, §09 : Brier, Calibration, CLV, Holdout)."""

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field


class ForecastRecord(BaseModel):
    """Enregistrement horodaté d'une prévision avant exécution du trade."""

    trade_id: str
    event_id: str
    theme: str = "general"
    strategy_name: str
    side: Literal["YES", "NO"]
    model_prob_yes: float = Field(ge=0.0, le=1.0)
    entry_price: float = Field(gt=0.0, lt=1.0)
    closing_price: float | None = Field(default=None, gt=0.0, lt=1.0)
    outcome: Literal[0, 1] | None = None
    stake_fraction: float = Field(default=0.0, ge=0.0, le=1.0)
    fee: float = Field(default=0.0, ge=0.0)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ForecastLedger:
    """Persistance JSONL des prévisions, résultats et idées testées (§08)."""

    def __init__(self, path: str | Path) -> None:
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def append(self, record: ForecastRecord) -> None:
        with self.path.open("a", encoding="utf-8") as f:
            f.write(record.model_dump_json() + "\n")

    def load_all(self) -> list[ForecastRecord]:
        if not self.path.exists():
            return []
        records: list[ForecastRecord] = []
        with self.path.open("r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line:
                    records.append(ForecastRecord.model_validate(json.loads(line)))
        return records
