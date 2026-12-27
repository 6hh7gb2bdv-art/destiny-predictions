"""Pipeline de backtest Football sur CSV Football-Data.co.uk avec vraies cotes Pinnacle.

Caractéristiques clés (pdf/1 §05-12, §16-17 & pdf/2 §03) :
- Séparation chronologique stricte In-Sample / Holdout (zéro fuite future).
- Option walk-forward / fenêtre croissante dans le Holdout (ne réentraîne que sur le passé).
- Modèle Poisson / Dixon-Coles régularisé (shrinkage L2 sur les forces d'attaque/défense).
- Référence Pinnacle sans marge (méthode Power corrigeant le Favorite-Longshot Bias).
- Calcul du Brier Score, Brier Skill Score vs Pinnacle, Log Loss, CLV (vs clôture Pinnacle) + t-stat.
- Enregistrement automatique de CHAQUE variante testée dans `strategy_trials` (Bonferroni / DSR).
- Export direct JSON pour le dashboard web & le journal.
"""

import csv
import json
import math
from dataclasses import asdict, dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Sequence

import httpx
import numpy as np
from scipy.optimize import minimize
from scipy.stats import t as student_t

from destiny_engine.backtest.trials_log import StrategyTrial, TrialsLog
from destiny_engine.core.sizing import monte_carlo_drawdown
from destiny_engine.core.sports import remove_vig_power
from destiny_engine.core.validation import deflated_sharpe_ratio, required_trades
from destiny_engine.models.poisson import predict_football_poisson

FOOTBALL_DATA_BASE = "https://www.football-data.co.uk/mmz4281"

LEAGUE_CODE_MAP = {
    "F1": "Ligue 1",
    "E0": "Premier League",
    "SP1": "La Liga",
    "I1": "Serie A",
    "D1": "Bundesliga",
}


@dataclass(frozen=True)
class HistoricalFootballMatch:
    """Un match historique issu de Football-Data.co.uk avec cotes Pinnacle ouverture & clôture."""

    date: datetime
    season: str
    league: str
    home_team: str
    away_team: str
    home_goals: int
    away_goals: int
    result: str  # "H" | "D" | "A"
    psh: float  # Pinnacle opening Home
    psd: float  # Pinnacle opening Draw
    psa: float  # Pinnacle opening Away
    psch: float  # Pinnacle closing Home
    pscd: float  # Pinnacle closing Draw
    psca: float  # Pinnacle closing Away


def download_football_data_csv(
    season: str,
    league_code: str,
    cache_dir: str | Path = "data/football_data",
    force: bool = False,
) -> Path:
    """Télécharge et met en cache un CSV officiel Football-Data.co.uk."""
    cache_path = Path(cache_dir)
    cache_path.mkdir(parents=True, exist_ok=True)
    dest = cache_path / f"{season}_{league_code}.csv"
    if dest.exists() and not force:
        return dest

    url = f"{FOOTBALL_DATA_BASE}/{season}/{league_code}.csv"
    with httpx.Client(timeout=20.0, follow_redirects=True) as client:
        resp = client.get(url)
        resp.raise_for_status()
        dest.write_bytes(resp.content)
    return dest


def _parse_date(raw: str) -> datetime | None:
    s = raw.strip()
    for fmt in ("%d/%m/%Y", "%d/%m/%y", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def _parse_float(raw: Any) -> float | None:
    if raw is None or str(raw).strip() == "":
        return None
    try:
        v = float(str(raw).strip())
        return v if v > 1.0 else None
    except ValueError:
        return None


def load_football_matches_csv(
    csv_path: str | Path,
    season: str,
    league_code: str,
) -> list[HistoricalFootballMatch]:
    """Charge les matchs possédant à la fois les cotes Pinnacle ouverture ET clôture."""
    path = Path(csv_path)
    league_label = LEAGUE_CODE_MAP.get(league_code, league_code)
    matches: list[HistoricalFootballMatch] = []

    with path.open("r", encoding="utf-8-sig", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            dt = _parse_date(row.get("Date", ""))
            ht = (row.get("HomeTeam") or "").strip()
            at = (row.get("AwayTeam") or "").strip()
            ftr = (row.get("FTR") or "").strip().upper()
            if not dt or not ht or not at or ftr not in ("H", "D", "A"):
                continue

            try:
                hg = int(float(row["FTHG"]))
                ag = int(float(row["FTAG"]))
            except (KeyError, ValueError, TypeError):
                continue

            psh = _parse_float(row.get("PSH"))
            psd = _parse_float(row.get("PSD"))
            psa = _parse_float(row.get("PSA"))
            psch = _parse_float(row.get("PSCH"))
            pscd = _parse_float(row.get("PSCD"))
            psca = _parse_float(row.get("PSCA"))
            if None in (psh, psd, psa, psch, pscd, psca):
                continue

            matches.append(
                HistoricalFootballMatch(
                    date=dt,
                    season=season,
                    league=league_label,
                    home_team=ht,
                    away_team=at,
                    home_goals=hg,
                    away_goals=ag,
                    result=ftr,
                    psh=float(psh),  # type: ignore[arg-type]
                    psd=float(psd),  # type: ignore[arg-type]
                    psa=float(psa),  # type: ignore[arg-type]
                    psch=float(psch),  # type: ignore[arg-type]
                    pscd=float(pscd),  # type: ignore[arg-type]
                    psca=float(psca),  # type: ignore[arg-type]
                )
            )
    matches.sort(key=lambda m: m.date)
    return matches


class PoissonTeamModel:
    """Modèle Poisson hiérarchique régularisé (L2 shrinkage) pour forces attaque/défense."""

    def __init__(self, l2_reg: float = 0.08, time_decay: float = 0.002, rho: float = -0.05) -> None:
        self.l2_reg = l2_reg
        self.time_decay = time_decay  # décroissance exponentielle par jour
        self.rho = rho
        self.teams: list[str] = []
        self.team_idx: dict[str, int] = {}
        self.attack: dict[str, float] = {}
        self.defense: dict[str, float] = {}
        self.home_adv: float = 0.20
        self.intercept: float = 0.25

    def fit(self, matches: Sequence[HistoricalFootballMatch]) -> "PoissonTeamModel":
        if not matches:
            raise ValueError("matches ne peut pas être vide pour l'entraînement.")

        teams = sorted({m.home_team for m in matches} | {m.away_team for m in matches})
        self.teams = teams
        self.team_idx = {t: i for i, t in enumerate(teams)}
        n_t = len(teams)

        ref_date = max(m.date for m in matches)
        hi = np.array([self.team_idx[m.home_team] for m in matches], dtype=int)
        ai = np.array([self.team_idx[m.away_team] for m in matches], dtype=int)
        hg = np.array([m.home_goals for m in matches], dtype=float)
        ag = np.array([m.away_goals for m in matches], dtype=float)
        days_ago = np.array([(ref_date - m.date).days for m in matches], dtype=float)
        weights = np.exp(-self.time_decay * days_ago) if self.time_decay > 0 else np.ones(len(matches))

        # Paramètres: [intercept, home_adv, atk_0..atk_{n-1}, def_0..def_{n-1}]
        avg_goals = max(0.5, float(np.mean(np.concatenate([hg, ag]))))
        x0 = np.zeros(2 + 2 * n_t)
        x0[0] = math.log(avg_goals)
        x0[1] = 0.20

        def _nll(params: np.ndarray) -> float:
            mu = params[0]
            ha = params[1]
            atk = params[2 : 2 + n_t]
            dfn = params[2 + n_t :]
            log_lh = np.clip(mu + ha + atk[hi] - dfn[ai], -3.0, 2.5)
            log_la = np.clip(mu + atk[ai] - dfn[hi], -3.0, 2.5)
            lh = np.exp(log_lh)
            la = np.exp(log_la)
            # NLL Poisson pondérée (sans constante log(k!))
            nll = float(np.sum(weights * ((lh - hg * log_lh) + (la - ag * log_la))))
            # Régularisation L2 (shrinkage vers la moyenne de ligue)
            reg = self.l2_reg * float(np.sum(atk**2) + np.sum(dfn**2))
            return nll + reg

        def _grad(params: np.ndarray) -> np.ndarray:
            mu = params[0]
            ha = params[1]
            atk = params[2 : 2 + n_t]
            dfn = params[2 + n_t :]
            lh = np.exp(np.clip(mu + ha + atk[hi] - dfn[ai], -3.0, 2.5))
            la = np.exp(np.clip(mu + atk[ai] - dfn[hi], -3.0, 2.5))
            err_h = weights * (lh - hg)
            err_a = weights * (la - ag)

            g = np.zeros_like(params)
            g[0] = float(np.sum(err_h + err_a))
            g[1] = float(np.sum(err_h))
            np.add.at(g[2 : 2 + n_t], hi, err_h)
            np.add.at(g[2 : 2 + n_t], ai, err_a)
            np.add.at(g[2 + n_t :], ai, -err_h)
            np.add.at(g[2 + n_t :], hi, -err_a)
            g[2:] += 2.0 * self.l2_reg * params[2:]
            return g

        res = minimize(_nll, x0, jac=_grad, method="L-BFGS-B", options={"maxiter": 250})
        p = res.x
        self.intercept = float(p[0])
        self.home_adv = float(p[1])
        atk_arr = p[2 : 2 + n_t]
        def_arr = p[2 + n_t :]
        # Centrage propre pour interprétabilité
        atk_mean = float(np.mean(atk_arr))
        def_mean = float(np.mean(def_arr))
        self.attack = {t: float(atk_arr[i] - atk_mean) for i, t in enumerate(teams)}
        self.defense = {t: float(def_arr[i] - def_mean) for i, t in enumerate(teams)}
        return self

    def predict_lambdas(self, home_team: str, away_team: str) -> tuple[float, float]:
        atk_h = self.attack.get(home_team, 0.0)
        def_h = self.defense.get(home_team, 0.0)
        atk_a = self.attack.get(away_team, 0.0)
        def_a = self.defense.get(away_team, 0.0)
        lh = math.exp(min(2.0, max(-1.5, self.intercept + self.home_adv + atk_h - def_a)))
        la = math.exp(min(2.0, max(-1.5, self.intercept + atk_a - def_h)))
        return lh, la

    def predict_1x2(self, home_team: str, away_team: str) -> tuple[float, float, float]:
        lh, la = self.predict_lambdas(home_team, away_team)
        res = predict_football_poisson(home_team, away_team, lh, la, rho=self.rho)
        return res.prob_home, res.prob_draw, res.prob_away


def _multiclass_brier(probs: np.ndarray, outcomes_idx: np.ndarray) -> float:
    """Brier Score multi-issues 1-N-2 normalisé par issue (mean((p_k - o_k)^2), ref hasard = 0.222)."""
    one_hot = np.zeros_like(probs)
    one_hot[np.arange(len(outcomes_idx)), outcomes_idx] = 1.0
    return float(np.mean((probs - one_hot) ** 2))


def _multiclass_log_loss(probs: np.ndarray, outcomes_idx: np.ndarray, eps: float = 1e-12) -> float:
    p_true = np.clip(probs[np.arange(len(outcomes_idx)), outcomes_idx], eps, 1.0 - eps)
    return float(-np.mean(np.log(p_true)))


def run_football_backtest(
    matches: Sequence[HistoricalFootballMatch],
    in_sample_seasons: Sequence[str],
    holdout_seasons: Sequence[str],
    strategy_name: str = "poisson_dixon_coles",
    l2_reg: float = 0.08,
    time_decay: float = 0.002,
    rho: float = -0.05,
    min_edge: float = 0.03,
    kelly_multiplier: float = 0.25,
    max_stake: float = 0.04,
    refit_every: int = 30,
    blend_with_market: float = 0.0,
    trials_log_path: str | Path = "data/strategy_trials.jsonl",
    export_paths: Sequence[str | Path] = ("data/backtest_report.json", "docs/data/backtest_report.json"),
    notes: str = "",
) -> dict[str, Any]:
    """Exécute un backtest football strictement hors-échantillon contre Pinnacle (ouverture & clôture).

    `blend_with_market` (0..1) permet de tester des variantes mixant le modèle et la proba
    Pinnacle d'ouverture sans marge (utile pour mesurer l'apport marginal du modèle).
    """
    in_set = set(in_sample_seasons)
    ho_set = set(holdout_seasons)

    train_matches = [m for m in matches if m.season in in_set]
    holdout_matches = [m for m in matches if m.season in ho_set]
    train_matches.sort(key=lambda m: m.date)
    holdout_matches.sort(key=lambda m: m.date)

    if len(train_matches) < 50 or len(holdout_matches) < 20:
        raise ValueError(
            f"Échantillon insuffisant: {len(train_matches)} in-sample, {len(holdout_matches)} holdout."
        )

    leagues_sorted = sorted({m.league for m in holdout_matches})
    res_map = {"H": 0, "D": 1, "A": 2}

    # Entraînement initial STRICTEMENT sur In-Sample
    history = list(train_matches)
    model = PoissonTeamModel(l2_reg=l2_reg, time_decay=time_decay, rho=rho).fit(history)

    model_probs_list: list[list[float]] = []
    open_fair_list: list[list[float]] = []
    close_fair_list: list[list[float]] = []
    outcome_idx_list: list[int] = []

    trades: list[dict[str, Any]] = []
    clvs_pct: list[float] = []
    clvs_prob: list[float] = []
    trade_returns: list[float] = []
    trade_stakes: list[float] = []
    trade_edges: list[float] = []

    bankroll = 1.0
    for idx, m in enumerate(holdout_matches):
        # Réentraînement optionnel en fenêtre croissante STRICTEMENT sur les matchs passés
        if refit_every > 0 and idx > 0 and idx % refit_every == 0:
            model = PoissonTeamModel(l2_reg=l2_reg, time_decay=time_decay, rho=rho).fit(history)

        raw_mp = list(model.predict_1x2(m.home_team, m.away_team))
        p_open = remove_vig_power([m.psh, m.psd, m.psa])
        p_close = remove_vig_power([m.psch, m.pscd, m.psca])

        if blend_with_market > 0.0:
            mp = [
                (1.0 - blend_with_market) * a + blend_with_market * b
                for a, b in zip(raw_mp, p_open)
            ]
            s_mp = sum(mp)
            mp = [x / s_mp for x in mp]
        else:
            mp = raw_mp

        model_probs_list.append(mp)
        open_fair_list.append(p_open)
        close_fair_list.append(p_close)
        y_idx = res_map[m.result]
        outcome_idx_list.append(y_idx)

        # Sélection du meilleur value bet 1-N-2 face à la cote Pinnacle d'OUVERTURE
        open_odds = [m.psh, m.psd, m.psa]
        side_names = ["1 (Dom.)", "N (Nul)", "2 (Ext.)"]
        best_k = None
        best_edge = -1.0
        for k in range(3):
            edge_k = mp[k] - (1.0 / open_odds[k])
            if edge_k > min_edge and (mp[k] * open_odds[k] - 1.0) > 0.0 and edge_k > best_edge:
                best_edge = edge_k
                best_k = k

        if best_k is not None:
            entry_odd = open_odds[best_k]
            p_win = mp[best_k]
            close_fair_prob = p_close[best_k]
            close_fair_odd = 1.0 / close_fair_prob
            b = entry_odd - 1.0
            full_k = max(0.0, (b * p_win - (1.0 - p_win)) / b)
            stake = min(max_stake, full_k * kelly_multiplier)
            if stake > 0.0:
                won = best_k == y_idx
                ret_unit = (entry_odd - 1.0) if won else -1.0
                clv_pct = ((entry_odd / close_fair_odd) - 1.0) * 100.0
                clv_prob = close_fair_prob - (1.0 / entry_odd)

                bankroll *= max(1e-6, 1.0 + stake * ret_unit)
                trades.append(
                    {
                        "date": m.date.strftime("%Y-%m-%d"),
                        "league": m.league,
                        "match": f"{m.home_team} vs {m.away_team}",
                        "pick": side_names[best_k],
                        "model_prob": round(p_win, 4),
                        "entry_odds": round(entry_odd, 3),
                        "close_fair_odds": round(close_fair_odd, 3),
                        "clv_pct": round(clv_pct, 2),
                        "stake_pct": round(stake * 100.0, 2),
                        "won": won,
                    }
                )
                clvs_pct.append(clv_pct)
                clvs_prob.append(clv_prob)
                trade_returns.append(ret_unit)
                trade_stakes.append(stake)
                trade_edges.append((1.0 if won else 0.0) - (1.0 / entry_odd))

        # Ajout STRICTEMENT après prédiction & décision
        history.append(m)

    mp_arr = np.array(model_probs_list, dtype=float)
    op_arr = np.array(open_fair_list, dtype=float)
    cl_arr = np.array(close_fair_list, dtype=float)
    y_arr = np.array(outcome_idx_list, dtype=int)

    brier_model = _multiclass_brier(mp_arr, y_arr)
    brier_open = _multiclass_brier(op_arr, y_arr)
    brier_close = _multiclass_brier(cl_arr, y_arr)
    bss_open = 1.0 - (brier_model / brier_open) if brier_open > 0 else 0.0
    bss_close = 1.0 - (brier_model / brier_close) if brier_close > 0 else 0.0

    ll_model = _multiclass_log_loss(mp_arr, y_arr)
    ll_open = _multiclass_log_loss(op_arr, y_arr)
    ll_close = _multiclass_log_loss(cl_arr, y_arr)

    # Calibration curve aplatie sur les prévisions 1-N-2
    flat_probs = mp_arr.ravel()
    one_hot = np.zeros_like(mp_arr)
    one_hot[np.arange(len(y_arr)), y_arr] = 1.0
    flat_y = one_hot.ravel()
    cal_bins = []
    for i in range(6):
        lo = i / 6.0
        hi = (i + 1) / 6.0
        mask = (flat_probs >= lo) & ((flat_probs < hi) if i < 5 else (flat_probs <= hi))
        if not np.any(mask):
            continue
        cal_bins.append(
            {
                "bin_low": round(lo, 2),
                "bin_high": round(hi, 2),
                "count": int(np.sum(mask)),
                "mean_forecast": round(float(np.mean(flat_probs[mask])), 4),
                "observed_frequency": round(float(np.mean(flat_y[mask])), 4),
            }
        )

    # Statistiques de trading & CLV
    n_trades = len(trades)
    wins_count = sum(1 for t in trades if t["won"])
    win_rate = (wins_count / n_trades) if n_trades > 0 else 0.0
    total_staked = sum(trade_stakes)
    profit_units = sum(s * r for s, r in zip(trade_stakes, trade_returns)) * 100.0  # en unités (1u = 1%)
    yield_pct = ((sum(s * r for s, r in zip(trade_stakes, trade_returns)) / total_staked) * 100.0) if total_staked > 0 else 0.0

    clv_mean_pct = clv_t_stat = clv_p_val = clv_pos_rate = None
    if len(clvs_pct) >= 2:
        c_arr = np.array(clvs_pct, dtype=float)
        clv_mean_pct = float(np.mean(c_arr))
        c_std = float(np.std(c_arr, ddof=1))
        clv_t_stat = float(clv_mean_pct / (c_std / math.sqrt(len(c_arr)))) if c_std > 0 else 0.0
        clv_p_val = float(1.0 - student_t.cdf(clv_t_stat, df=len(c_arr) - 1))
        clv_pos_rate = float(np.mean(c_arr > 0))

    ret_t_stat = req_n = dsr_prob = None
    if len(trade_edges) >= 2:
        e_arr = np.array(trade_edges, dtype=float)
        e_mean = float(np.mean(e_arr))
        e_std = float(np.std(e_arr, ddof=1))
        ret_t_stat = float(e_mean / (e_std / math.sqrt(len(e_arr)))) if e_std > 0 else 0.0
        if e_mean > 0.002:
            req_n = required_trades(e_mean)

    # Journalisation automatique dans strategy_trials (pdf/1 §08)
    tlog = TrialsLog(trials_log_path)
    existing_trials = tlog.load_all()
    total_m = len(existing_trials) + 1
    bonf_alpha = 0.05 / total_m

    # Test Bonferroni sur la CLV (signal le plus propre, pdf/1 §09)
    passes_bonf = bool(clv_p_val is not None and clv_p_val < bonf_alpha and (clv_mean_pct or 0.0) > 0)

    if len(trade_returns) >= 5:
        r_arr = np.array(trade_returns, dtype=float)
        r_std = float(np.std(r_arr, ddof=1))
        if r_std > 0:
            dsr_prob = deflated_sharpe_ratio(float(np.mean(r_arr) / r_std), len(r_arr), total_m)

    mc = (
        monte_carlo_drawdown(
            trade_returns,
            stake_fraction=max(1e-4, float(np.mean(trade_stakes))),
            n_paths=2000,
        )
        if n_trades >= 5
        else None
    )

    params = {
        "l2_reg": l2_reg,
        "time_decay": time_decay,
        "rho": rho,
        "min_edge": min_edge,
        "kelly_multiplier": kelly_multiplier,
        "max_stake": max_stake,
        "refit_every": refit_every,
        "blend_with_market": blend_with_market,
    }

    trial = StrategyTrial(
        trial_id=f"trial_{total_m:03d}",
        strategy_name=strategy_name,
        leagues=leagues_sorted,
        in_sample_seasons=list(in_sample_seasons),
        holdout_seasons=list(holdout_seasons),
        params=params,
        n_in_sample=len(train_matches),
        n_holdout=len(holdout_matches),
        n_trades=n_trades,
        win_rate=round(win_rate, 4),
        yield_pct=round(yield_pct, 2),
        profit_units=round(profit_units, 2),
        brier_model=round(brier_model, 5),
        brier_pinnacle_open=round(brier_open, 5),
        brier_pinnacle_close=round(brier_close, 5),
        bss_vs_pinnacle_open=round(bss_open, 5),
        bss_vs_pinnacle_close=round(bss_close, 5),
        log_loss_model=round(ll_model, 5),
        log_loss_pinnacle_open=round(ll_open, 5),
        clv_mean_pct=round(clv_mean_pct, 3) if clv_mean_pct is not None else None,
        clv_t_stat=round(clv_t_stat, 3) if clv_t_stat is not None else None,
        clv_positive_rate=round(clv_pos_rate, 4) if clv_pos_rate is not None else None,
        return_t_stat=round(ret_t_stat, 3) if ret_t_stat is not None else None,
        required_trades=req_n,
        total_trials_m=total_m,
        bonferroni_alpha=round(bonf_alpha, 5),
        passes_bonferroni=passes_bonf,
        dsr_prob=round(dsr_prob, 4) if dsr_prob is not None else None,
        notes=notes,
    )
    tlog.append(trial)

    all_trials = tlog.load_all()
    report: dict[str, Any] = {
        "latest_trial": trial.model_dump(mode="json"),
        "holdout_summary": {
            "n_in_sample": len(train_matches),
            "n_holdout": len(holdout_matches),
            "in_sample_range": f"{train_matches[0].date.strftime('%Y-%m-%d')} → {train_matches[-1].date.strftime('%Y-%m-%d')}",
            "holdout_range": f"{holdout_matches[0].date.strftime('%Y-%m-%d')} → {holdout_matches[-1].date.strftime('%Y-%m-%d')}",
            "brier_model": round(brier_model, 5),
            "brier_pinnacle_open": round(brier_open, 5),
            "brier_pinnacle_close": round(brier_close, 5),
            "bss_vs_pinnacle_open": round(bss_open, 5),
            "bss_vs_pinnacle_close": round(bss_close, 5),
            "log_loss_model": round(ll_model, 5),
            "log_loss_pinnacle_open": round(ll_open, 5),
            "log_loss_pinnacle_close": round(ll_close, 5),
            "final_bankroll_multiple": round(bankroll, 4),
            "n_trades": n_trades,
            "win_rate": round(win_rate, 4),
            "yield_pct": round(yield_pct, 2),
            "profit_units": round(profit_units, 2),
            "clv_mean_pct": round(clv_mean_pct, 3) if clv_mean_pct is not None else None,
            "clv_t_stat": round(clv_t_stat, 3) if clv_t_stat is not None else None,
            "clv_p_value": round(clv_p_val, 4) if clv_p_val is not None else None,
            "clv_positive_rate": round(clv_pos_rate, 4) if clv_pos_rate is not None else None,
            "return_t_stat": round(ret_t_stat, 3) if ret_t_stat is not None else None,
            "required_trades": req_n,
            "total_trials_m": total_m,
            "bonferroni_alpha": round(bonf_alpha, 5),
            "passes_bonferroni": passes_bonf,
            "dsr_prob": round(dsr_prob, 4) if dsr_prob is not None else None,
            "monte_carlo": asdict(mc) if mc is not None else None,
        },
        "calibration": cal_bins,
        "recent_trades": trades[-25:][::-1],
        "strategy_trials": [t.model_dump(mode="json") for t in reversed(all_trials)],
    }

    for out_path in export_paths:
        p = Path(out_path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    return report
