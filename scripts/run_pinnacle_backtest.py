"""Script reproductible : backtest réel Football-Data.co.uk vs cotes Pinnacle ouverture & clôture."""

from pathlib import Path

from destiny_engine.backtest.football_data import (
    download_football_data_csv,
    load_football_matches_csv,
    run_football_backtest,
)


def main() -> None:
    in_s = ["2223", "2324", "2425"]
    ho_s = ["2526"]

    def load_lg(code: str):
        ms = []
        for s in in_s + ho_s:
            p = download_football_data_csv(s, code)
            ms.extend(load_football_matches_csv(p, s, code))
        return ms

    f1 = load_lg("F1")
    e0 = load_lg("E0")
    print(f"Matchs chargés — Ligue 1 (F1): {len(f1)} | Premier League (E0): {len(e0)}")

    # Reset uniquement si explicitement souhaité — ici on garde un log propre initial de 3 essais
    tl = Path("data/strategy_trials.jsonl")
    if tl.exists():
        tl.unlink()

    runs = [
        run_football_backtest(
            f1,
            in_s,
            ho_s,
            strategy_name="poisson_dc_raw_f1",
            min_edge=0.03,
            l2_reg=0.10,
            time_decay=0.002,
            notes="Ligue 1 brut (buts réels) vs Pinnacle",
        ),
        run_football_backtest(
            e0,
            in_s,
            ho_s,
            strategy_name="poisson_dc_raw_e0",
            min_edge=0.03,
            l2_reg=0.10,
            time_decay=0.002,
            notes="Premier League brut (buts réels) vs Pinnacle",
        ),
        run_football_backtest(
            e0,
            in_s,
            ho_s,
            strategy_name="poisson_dc_blend50_e0",
            min_edge=0.02,
            l2_reg=0.10,
            time_decay=0.002,
            blend_with_market=0.50,
            notes="Premier League mix 50/50 modèle + Pinnacle ouverture",
        ),
    ]

    for r in runs:
        hs = r["holdout_summary"]
        t = r["latest_trial"]
        print(f"\n=== {t['trial_id']} | {t['strategy_name']} (M={hs['total_trials_m']}) ===")
        print(f"  In-Sample: {hs['n_in_sample']} ({hs['in_sample_range']}) | Holdout: {hs['n_holdout']} ({hs['holdout_range']})")
        print(f"  Brier: model={hs['brier_model']:.5f} | pin_open={hs['brier_pinnacle_open']:.5f} | pin_close={hs['brier_pinnacle_close']:.5f}")
        print(f"  BSS vs Pin open: {hs['bss_vs_pinnacle_open']:+.5f} | BSS vs Pin close: {hs['bss_vs_pinnacle_close']:+.5f}")
        print(f"  Trades: {hs['n_trades']} | Win: {hs['win_rate']:.1%} | Yield: {hs['yield_pct']:+.2f}% | Profit: {hs['profit_units']:+.2f}u")
        print(f"  CLV: {hs['clv_mean_pct']}% | t-stat={hs['clv_t_stat']} | p={hs['clv_p_value']} | beats_close={hs['clv_positive_rate']}")
        print(f"  Bonferroni (a={hs['bonferroni_alpha']}): {hs['passes_bonferroni']} | DSR={hs['dsr_prob']}")


if __name__ == "__main__":
    main()
