"""Modèles de projection (pdf/1 §15 & pdf/2 §03)."""

from destiny_engine.models.digital_option import DigitalOptionResult, digital_option_prob
from destiny_engine.models.game_sim import (
    GameSimulationResult,
    PlayerPropSimResult,
    simulate_game,
    simulate_player_prop,
)
from destiny_engine.models.poisson import PoissonMatchResult, predict_football_poisson
from destiny_engine.models.tabular import TabularProjectionModel

__all__ = [
    "DigitalOptionResult",
    "GameSimulationResult",
    "PlayerPropSimResult",
    "PoissonMatchResult",
    "TabularProjectionModel",
    "digital_option_prob",
    "predict_football_poisson",
    "simulate_game",
    "simulate_player_prop",
]
