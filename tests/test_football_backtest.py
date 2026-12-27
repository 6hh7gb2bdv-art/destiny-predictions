"""Tests du pipeline Football-Data.co.uk, modèle Poisson et registre strategy_trials."""

from pathlib import Path

import pytest

from destiny_engine.backtest.football_data import (
    PoissonTeamModel,
    load_football_matches_csv,
    run_football_backtest,
)
from destiny_engine.backtest.trials_log import TrialsLog

SAMPLE_CSV = """Date,HomeTeam,AwayTeam,FTHG,FTAG,FTR,PSH,PSD,PSA,PSCH,PSCD,PSCA
01/08/2024,PSG,Lyon,3,1,H,1.45,4.80,6.50,1.40,5.00,7.00
08/08/2024,Lyon,OM,1,1,D,2.30,3.40,3.10,2.20,3.45,3.25
15/08/2024,OM,PSG,1,2,A,3.80,3.60,1.95,4.00,3.70,1.88
22/08/2024,PSG,OM,2,0,H,1.50,4.50,6.00,1.48,4.60,6.20
"""


def test_load_csv_and_fit_model(tmp_path: Path):
    p = tmp_path / "2425_F1.csv"
    p.write_text(SAMPLE_CSV, encoding="utf-8")
    matches = load_football_matches_csv(p, "2425", "F1")
    assert len(matches) == 4
    assert matches[0].home_team == "PSG"
    assert matches[0].psch == pytest.approx(1.40)

    model = PoissonTeamModel(l2_reg=0.1).fit(matches)
    p1, px, p2 = model.predict_1x2("PSG", "OM")
    assert pytest.approx(p1 + px + p2, abs=1e-4) == 1.0
    assert p1 > p2


def test_backtest_strict_split_and_trials_log(tmp_path: Path):
    # Construit un dataset synthétique suffisant sur 2 saisons
    rows = ["Date,HomeTeam,AwayTeam,FTHG,FTAG,FTR,PSH,PSD,PSA,PSCH,PSCD,PSCA"]
    teams = ["A", "B", "C", "D"]
    for year, count in [(2024, 60), (2025, 30)]:
        for i in range(count):
            ht = teams[i % 4]
            at = teams[(i + 1) % 4]
            hg = 2 if ht in ("A", "B") else 1
            ag = 1 if at in ("A", "B") else 0
            ftr = "H" if hg > ag else ("D" if hg == ag else "A")
            day = (i % 28) + 1
            month = ((i // 28) % 9) + 1
            rows.append(
                f"{day:02d}/{month:02d}/{year},{ht},{at},{hg},{ag},{ftr},2.00,3.40,3.80,1.90,3.50,4.00"
            )
    p24 = tmp_path / "2425_F1.csv"
    p25 = tmp_path / "2526_F1.csv"
    p24.write_text("\n".join(rows[:61]), encoding="utf-8")
    p25.write_text("\n".join([rows[0]] + rows[61:]), encoding="utf-8")

    matches = load_football_matches_csv(p24, "2425", "F1") + load_football_matches_csv(
        p25, "2526", "F1"
    )
    trials_path = tmp_path / "strategy_trials.jsonl"
    out_json = tmp_path / "report.json"

    r1 = run_football_backtest(
        matches,
        in_sample_seasons=["2425"],
        holdout_seasons=["2526"],
        strategy_name="var_1",
        min_edge=0.02,
        trials_log_path=trials_path,
        export_paths=[out_json],
    )
    r2 = run_football_backtest(
        matches,
        in_sample_seasons=["2425"],
        holdout_seasons=["2526"],
        strategy_name="var_2",
        min_edge=0.05,
        trials_log_path=trials_path,
        export_paths=[out_json],
    )

    assert out_json.exists()
    tlog = TrialsLog(trials_path)
    assert tlog.count() == 2
    assert r1["holdout_summary"]["total_trials_m"] == 1
    assert r2["holdout_summary"]["total_trials_m"] == 2
    assert r2["holdout_summary"]["bonferroni_alpha"] == pytest.approx(0.025)
    assert "brier_model" in r2["holdout_summary"]
    assert "bss_vs_pinnacle_open" in r2["holdout_summary"]
    assert "clv_mean_pct" in r2["holdout_summary"]
    assert "clv_t_stat" in r2["holdout_summary"]
