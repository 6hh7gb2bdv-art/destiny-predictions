"""Module 15 (pdf/1) : Pricing d'option digitale pour marchés crypto court terme (ex: BTC 15 min)."""

import math
from dataclasses import dataclass

from scipy.stats import norm

MINUTES_PER_YEAR = 525_600.0


@dataclass(frozen=True)
class DigitalOptionResult:
    """Probabilité juste d'un contrat YES (clôture > strike K) sous modèle log-normal."""

    spot: float
    strike: float
    annual_volatility: float
    minutes_remaining: float
    d2: float
    prob_above_strike: float


def digital_option_prob(
    spot: float,
    strike: float,
    annual_volatility: float,
    minutes_remaining: float,
    drift: float = 0.0,
) -> DigitalOptionResult:
    """Calcule P(up) = N(d2) avec d2 = (ln(S/K) + (drift - 0.5*sigma^2)*tau) / (sigma*sqrt(tau)).

    Pour les fenêtres courtes (15 min), le terme de dérive est négligeable: d2 ≈ ln(S/K)/(sigma*sqrt(tau)).
    """
    if spot <= 0 or strike <= 0:
        raise ValueError("spot et strike doivent être > 0.")
    if annual_volatility <= 0:
        raise ValueError("annual_volatility doit être > 0.")
    if minutes_remaining <= 0:
        raise ValueError("minutes_remaining doit être > 0.")

    tau = minutes_remaining / MINUTES_PER_YEAR
    vol_sqrt_t = annual_volatility * math.sqrt(tau)
    d2 = (math.log(spot / strike) + (drift - 0.5 * annual_volatility**2) * tau) / vol_sqrt_t
    prob = float(norm.cdf(d2))

    return DigitalOptionResult(
        spot=spot,
        strike=strike,
        annual_volatility=annual_volatility,
        minutes_remaining=minutes_remaining,
        d2=d2,
        prob_above_strike=prob,
    )
