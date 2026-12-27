"""Interface CLI Typer/Rich pour Destiny Prediction Engine."""

import typer
from rich.console import Console
from rich.table import Table

from destiny_engine.core.edge import evaluate_trade
from destiny_engine.core.market import remove_overround
from destiny_engine.core.sizing import position_size
from destiny_engine.mcp_server import mcp
from destiny_engine.models.digital_option import digital_option_prob
from destiny_engine.models.game_sim import simulate_game

app = typer.Typer(help="Destiny Prediction Engine — Statistique, ML & Serveur MCP.")
console = Console()


@app.command()
def edge(
    prob: float = typer.Option(..., help="Probabilité estimée par votre modèle (0-1)"),
    ask: float = typer.Option(..., help="Prix ask du contrat YES (0-1)"),
    bid: float | None = typer.Option(None, help="Prix bid du contrat YES (0-1)"),
    fee: float = typer.Option(0.01, help="Frais par contrat"),
    model_error: float = typer.Option(0.03, help="Erreur estimée du modèle"),
    days: float | None = typer.Option(None, help="Jours avant résolution"),
    kelly_mult: float = typer.Option(0.25, help="Multiplicateur Kelly (0.25 = quart de Kelly)"),
) -> None:
    """Évalue l'edge nette, la règle de décision et la taille de position Kelly."""
    res = evaluate_trade(prob, ask, bid, fee=fee, model_error=model_error, days_to_resolution=days)
    yes_exec_price = ask if res.side == "YES" else (bid if bid is not None else ask)
    stake = (
        position_size(prob, yes_exec_price, res.side, kelly_mult, fee=fee)
        if res.passes_gate and res.side in ("YES", "NO") and yes_exec_price > 0.0
        else 0.0
    )

    table = Table(title="Analyse d'Edge & Sizing")
    table.add_column("Métrique", style="cyan")
    table.add_column("Valeur", style="bold")
    table.add_row("Sens", res.side)
    table.add_row("Edge brute", f"{res.gross_edge:.2%}")
    table.add_row("EV nette", f"{res.net_ev:.2%}")
    table.add_row("Passe le filtre ?", "OUI" if res.passes_gate else "NON")
    table.add_row("Taille Kelly recommandée", f"{stake:.2%} de la bankroll")
    if res.annualized_return is not None:
        if res.annualized_return == float("inf") or res.annualized_return > 1e12:
            table.add_row("Rendement annualisé", "> 1e12% (très court terme)")
        else:
            table.add_row("Rendement annualisé", f"{res.annualized_return:.1%}")
    table.add_row("Raison", res.reason)
    console.print(table)


@app.command()
def overround(prices: list[float] = typer.Argument(..., help="Prix asks des issues")) -> None:
    """Supprime l'overround d'un marché multi-issues."""
    res = remove_overround(prices)
    console.print(f"Somme brute: [bold]{res.raw_sum:.4f}[/bold] (overround: {res.overround:+.4f})")
    console.print(f"Probabilités justes: {[round(p, 4) for p in res.fair_probabilities]}")
    if res.is_arbitrage:
        console.print(f"[green]Arbitrage détecté: +{res.arbitrage_gross_profit:.4f} par set![/green]")


@app.command()
def btc15m(
    spot: float = typer.Option(..., help="Prix actuel S"),
    strike: float = typer.Option(..., help="Prix d'ouverture K"),
    vol: float = typer.Option(0.50, help="Volatilité annuelle (ex: 0.50)"),
    minutes: float = typer.Option(5.0, help="Minutes restantes"),
) -> None:
    """Calcule la probabilité juste d'un marché binaire court terme (pdf/1 §15)."""
    res = digital_option_prob(spot, strike, vol, minutes)
    console.print(f"d2 = {res.d2:.4f} -> [bold green]P(up) = {res.prob_above_strike:.2%}[/bold green]")


@app.command()
def sim_game(
    home: str = typer.Option(..., help="Équipe à domicile"),
    away: str = typer.Option(..., help="Équipe à l'extérieur"),
    home_mean: float = typer.Option(..., help="Score projeté domicile"),
    away_mean: float = typer.Option(..., help="Score projeté extérieur"),
    home_std: float = typer.Option(10.5, help="Écart-type score domicile"),
    away_std: float = typer.Option(10.5, help="Écart-type score extérieur"),
    spread: float | None = typer.Option(None, help="Ligne spread domicile (ex: -2.5)"),
    total: float | None = typer.Option(None, help="Ligne total points"),
) -> None:
    """Simule un match sportif par Monte Carlo (10 000 tirages)."""
    res = simulate_game(
        home,
        away,
        home_mean,
        away_mean,
        home_std=home_std,
        away_std=away_std,
        spread_line_home=spread,
        total_line=total,
    )
    console.print(f"{home} {res.home_win_prob:.1%} vs {away} {res.away_win_prob:.1%}")
    console.print(f"Score moyen: {res.mean_home_score:.1f} - {res.mean_away_score:.1f} (Total {res.mean_total:.1f})")
    if res.cover_prob_home is not None:
        console.print(f"P(cover {spread:+}): {res.cover_prob_home:.1%}")
    if res.over_prob is not None:
        console.print(f"P(over {total}): {res.over_prob:.1%}")


@app.command()
def serve_mcp() -> None:
    """Lance le serveur MCP FastMCP (stdio)."""
    mcp.run()


@app.command()
def web(
    host: str = typer.Option("127.0.0.1", help="Hôte d'écoute"),
    port: int = typer.Option(8000, help="Port HTTP"),
) -> None:
    """Lance le dashboard web interactif Destiny Prediction Engine."""
    from destiny_engine.web.app import run_server

    console.print(f"[bold green]Dashboard disponible sur http://{host}:{port}[/bold green]")
    run_server(host=host, port=port)


@app.command("backtest-football")
def backtest_football(
    league: str = typer.Option("F1", help="Code Football-Data (F1, E0, SP1, I1, D1)"),
    in_sample: str = typer.Option("2223,2324,2425", help="Saisons d'entraînement séparées par virgule"),
    holdout: str = typer.Option("2526", help="Saisons hors-échantillon (holdout)"),
    name: str = typer.Option("poisson_dixon_coles", help="Nom de la variante (strategy_trials)"),
    min_edge: float = typer.Option(0.03, help="Seuil d'edge minimum (ex: 0.03 = 3%)"),
    l2_reg: float = typer.Option(0.08, help="Régularisation L2 (shrinkage)"),
    blend: float = typer.Option(0.0, help="Mix avec Pinnacle ouverture sans marge (0..1)"),
) -> None:
    """Exécute un backtest football strict vs Pinnacle (ouverture & clôture) et journalise l'essai."""
    from destiny_engine.backtest.football_data import (
        download_football_data_csv,
        load_football_matches_csv,
        run_football_backtest,
    )

    in_seasons = [s.strip() for s in in_sample.split(",") if s.strip()]
    ho_seasons = [s.strip() for s in holdout.split(",") if s.strip()]
    matches = []
    for s in in_seasons + ho_seasons:
        csv_p = download_football_data_csv(s, league)
        matches.extend(load_football_matches_csv(csv_p, s, league))

    rep = run_football_backtest(
        matches,
        in_sample_seasons=in_seasons,
        holdout_seasons=ho_seasons,
        strategy_name=name,
        min_edge=min_edge,
        l2_reg=l2_reg,
        blend_with_market=blend,
    )
    hs = rep["holdout_summary"]
    table = Table(title=f"Backtest {league} ({name}) — Holdout {', '.join(ho_seasons)}")
    table.add_column("Métrique", style="cyan")
    table.add_column("Valeur", style="bold")
    table.add_row("Matchs In-Sample / Holdout", f"{hs['n_in_sample']} / {hs['n_holdout']}")
    table.add_row("Brier Modèle vs Pinnacle ouv.", f"{hs['brier_model']:.5f} vs {hs['brier_pinnacle_open']:.5f}")
    table.add_row("BSS vs Pinnacle ouv. / clôture", f"{hs['bss_vs_pinnacle_open']:+.4f} / {hs['bss_vs_pinnacle_close']:+.4f}")
    table.add_row("Trades pris / Yield", f"{hs['n_trades']} / {hs['yield_pct']:+.2f}%")
    table.add_row("CLV moy. / t-stat", f"{hs['clv_mean_pct']}% / t={hs['clv_t_stat']}")
    table.add_row("Essais cumulés (M) / Bonferroni", f"M={hs['total_trials_m']} / {'OUI' if hs['passes_bonferroni'] else 'NON'}")
    console.print(table)


if __name__ == "__main__":
    app()
