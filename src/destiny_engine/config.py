"""Configuration globale du moteur de prédictions."""

from pydantic import BaseModel, Field


class EngineConfig(BaseModel):
    """Paramètres par défaut du moteur statistique et de gestion du risque."""

    default_fee: float = Field(default=0.01, ge=0.0, le=0.5, description="Frais par contrat (ex: 1¢)")
    default_model_error: float = Field(
        default=0.03, ge=0.0, le=0.5, description="Incertitude du modèle en probabilité"
    )
    kelly_fraction: float = Field(
        default=0.25, gt=0.0, le=1.0, description="Fraction de Kelly (0.25 à 0.5 recommandé)"
    )
    max_theme_exposure: float = Field(
        default=0.15, gt=0.0, le=1.0, description="Plafond d'exposition par thème/événement"
    )
    max_single_bet: float = Field(
        default=0.10, gt=0.0, le=1.0, description="Plafond sur un pari individuel"
    )
    prior_alpha: float = Field(default=2.0, gt=0.0, description="Prior Beta alpha (shrinkage)")
    prior_beta: float = Field(default=2.0, gt=0.0, description="Prior Beta beta (shrinkage)")
    monte_carlo_paths: int = Field(default=10_000, ge=100, description="Nombre de tirages Monte Carlo")
    max_acceptable_drawdown_1in20: float = Field(
        default=0.30, gt=0.0, le=1.0, description="Drawdown max acceptable (95e percentile)"
    )
