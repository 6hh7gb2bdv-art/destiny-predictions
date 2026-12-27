# Destiny Prediction Engine

Moteur statistique, ML et serveur MCP pour **marchés de prédiction** (Polymarket, Kalshi, crypto court terme) et **paris sportifs** (simulations de matchs, player props, cotes).

Basé sur les deux guides de référence dans `pdf/1` et `pdf/2` :
- **`pdf/1` — Statistique & gestion du risque** : suppression d'overround, edge nette après frais/demi-spread/erreur modèle, mise à jour bayésienne en log-odds & Beta shrinkage, Brier score, Log loss, Brier Skill Score, calibration, Favorite-Longshot bias, $t$-statistique regroupée par événement, correction de Bonferroni, Deflated Sharpe Ratio, Closing Line Value (CLV), Kelly fractionnaire + plafonds thématiques, rendement annualisé, simulation Monte Carlo de drawdown et pricing d'option digitale ($N(d_2)$).
- **`pdf/2` — Pipeline Data, ML & MCP** : connecteurs unifiés (Polymarket, Kalshi, ESPN), modèles tabulaires (`LightGBM` / `XGBoost` / `HistGradientBoosting`), simulateur Monte Carlo de matchs & props, backtester avec *holdout* out-of-sample et serveur **FastMCP**.

## Installation

```powershell
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
```

## Utilisation CLI

```powershell
# Analyser un trade potentiel (edge + filtre de bruit + quart de Kelly)
destiny edge --prob 0.58 --ask 0.48 --bid 0.46 --days 30

# Supprimer l'overround d'un marché à 3 issues
destiny overround 0.40 0.35 0.30

# Option digitale BTC 15 min
destiny btc15m --spot 95095 --strike 95000 --vol 0.50 --minutes 5

# Simulation Monte Carlo d'un match
destiny sim-game --home "Lions" --away "Bears" --home-mean 27.5 --away-mean 21.0 --spread -2.5 --total 47.5

# Lancer le serveur MCP (stdio)
destiny-mcp
```

## Tests

```powershell
.\.venv\Scripts\pytest.exe -v
```
