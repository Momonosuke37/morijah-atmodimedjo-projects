"""Build chart data for the gasoline-demand case study.

Recreates the HW1 specification (ECO 6427, Spring 2025):
    lgaspcar ~ lincomep + lrpmg + lcarpcap
and builds added-variable (Frisch-Waugh) plots for the price coefficient:
  * pooled OLS: residualize on the other regressors
  * fixed effects: residualize on the other regressors + country dummies
The slope of each scatter equals that model's price coefficient exactly, so the chart
shows the same numbers as the Stata log.

Usage: python gasoline_data.py <gasoline.csv> <out.json>
"""
import json
import sys

import numpy as np
import pandas as pd

STATA_POOLED_PRICE = -0.8917979   # HW1 log, reg
STATA_FE_PRICE = -0.3217025       # HW1 log, xtreg, fe
TOLERANCE = 1e-4


def residualize(y: np.ndarray, X: np.ndarray) -> np.ndarray:
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    return y - X @ beta


def added_variable(df: pd.DataFrame, with_country_fe: bool) -> tuple[np.ndarray, np.ndarray, float]:
    controls = df[["lincomep", "lcarpcap"]].to_numpy()
    if with_country_fe:
        dummies = pd.get_dummies(df["country"], dtype=float).to_numpy()
        X = np.column_stack([controls, dummies])
    else:
        X = np.column_stack([np.ones(len(df)), controls])
    y_res = residualize(df["lgaspcar"].to_numpy(), X)
    x_res = residualize(df["lrpmg"].to_numpy(), X)
    slope = float(x_res @ y_res / (x_res @ x_res))
    return x_res, y_res, slope


def main(src: str, out: str) -> None:
    df = pd.read_csv(src)
    if df.isna().any().any():
        raise ValueError("gasoline.csv has missing values; expected a balanced panel")

    x_p, y_p, slope_p = added_variable(df, with_country_fe=False)
    x_f, y_f, slope_f = added_variable(df, with_country_fe=True)

    for name, got, want in [("pooled", slope_p, STATA_POOLED_PRICE), ("fe", slope_f, STATA_FE_PRICE)]:
        if abs(got - want) > TOLERANCE:
            raise ValueError(f"{name} slope {got:.6f} does not match Stata {want:.6f}")

    payload = {
        "source": "Baltagi & Griffin (1983) gasoline panel, as distributed with Baltagi's Econometric Analysis of Panel Data",
        "n_obs": int(len(df)),
        "n_countries": int(df["country"].nunique()),
        "years": [int(df["year"].min()), int(df["year"].max())],
        "models": {
            "pooled": {"price": round(slope_p, 3), "income": 0.890, "label": "Pooled OLS"},
            "re": {"price": -0.420, "income": 0.555, "label": "Random effects"},
            "fe": {"price": round(slope_f, 3), "income": 0.662, "label": "Fixed effects"},
        },
        "rho": 0.818,
        "points": {
            "pooled": [[round(float(a), 4), round(float(b), 4)] for a, b in zip(x_p, y_p)],
            "fe": [[round(float(a), 4), round(float(b), 4)] for a, b in zip(x_f, y_f)],
        },
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))
    print(f"ok  n={payload['n_obs']} countries={payload['n_countries']} "
          f"years={payload['years']} pooled={slope_p:.4f} fe={slope_f:.4f}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
