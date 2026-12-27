"""Modèle tabulaire ML (pdf/2 §03) : LightGBM / XGBoost avec fallback scikit-learn."""

from dataclasses import dataclass
from typing import Any

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor


@dataclass
class TabularProjectionModel:
    """Modèle de projection pour player props, totaux ou probabilités d'issue.

    Utilise LightGBM ou XGBoost s'ils sont installés, sinon HistGradientBoosting (scikit-learn).
    """

    task: str = "classification"  # "classification" | "regression"
    backend: str = "auto"  # "auto" | "lightgbm" | "xgboost" | "sklearn"
    random_state: int = 42

    def __post_init__(self) -> None:
        self._estimator: Any = self._build_estimator()
        self.is_fitted = False

    def _build_estimator(self) -> Any:
        choice = self.backend.lower()
        if choice in ("auto", "lightgbm"):
            try:
                import lightgbm as lgb  # type: ignore

                if self.task == "classification":
                    return lgb.LGBMClassifier(random_state=self.random_state, verbose=-1)
                return lgb.LGBMRegressor(random_state=self.random_state, verbose=-1)
            except ImportError:
                if choice == "lightgbm":
                    raise
        if choice in ("auto", "xgboost"):
            try:
                import xgboost as xgb  # type: ignore

                if self.task == "classification":
                    return xgb.XGBClassifier(random_state=self.random_state, eval_metric="logloss")
                return xgb.XGBRegressor(random_state=self.random_state)
            except ImportError:
                if choice == "xgboost":
                    raise

        if self.task == "classification":
            return HistGradientBoostingClassifier(random_state=self.random_state)
        return HistGradientBoostingRegressor(random_state=self.random_state)

    def fit(self, X: np.ndarray, y: np.ndarray) -> "TabularProjectionModel":
        """Entraîne le modèle sur les features historiques."""
        self._estimator.fit(X, y)
        self.is_fitted = True
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        """Retourne P(y=1) en classification ou la valeur projetée en régression."""
        if not self.is_fitted:
            raise RuntimeError("Le modèle doit être entraîné avec fit() avant predict().")
        if self.task == "classification":
            return np.asarray(self._estimator.predict_proba(X)[:, 1], dtype=float)
        return np.asarray(self._estimator.predict(X), dtype=float)
