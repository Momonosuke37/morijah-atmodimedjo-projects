"""Build chart data for the oil / OPEC / ExxonMobil case study.

Recreates the monthly series used in the ISM 6405 group project (Spring 2026) from the
project's raw files: daily crude-oil prices -> monthly average; daily XOM prices -> month-end
close; OPEC production (monthly). Window 2010-01 to 2022-12, as in the final paper.

Model statistics (regressions, t-test, regime means, lag correlations) are copied from the
outputs of the team's final Deliverable 4 notebook (updated version), not re-estimated here.

Usage: python oil_data.py <crude_oil.csv> <stock_prices.csv> <opec.csv> <out.json>
"""
import json
import sys

import pandas as pd

# The project's XOM price file ends in June 2022, so complete months run 2010-01 to 2022-06.
START, END = "2010-01", "2022-06"
EXPECTED_MONTHS = 150
PAPER_LEVEL_CORR_OIL_XOM = 0.49   # final paper, section 4.3


def monthly_oil(path: str) -> pd.Series:
    df = pd.read_csv(path)
    df["Date"] = pd.to_datetime(df["Date"], format="%d-%b-%y")
    return df.set_index("Date")["Price"].resample("MS").mean()


def monthly_xom(path: str) -> pd.Series:
    df = pd.read_csv(path, parse_dates=["Date"])
    xom = df[df["Symbol"] == "XOM"].set_index("Date")["Close"].sort_index()
    if xom.empty:
        raise ValueError("no XOM rows in stock file")
    return xom.resample("MS").last()


def monthly_opec(path: str) -> pd.Series:
    df = pd.read_csv(path)
    df["Date"] = pd.to_datetime(df["Date"], format="%Y-%m")
    return df.set_index("Date").iloc[:, 0]


def main(oil_csv: str, stock_csv: str, opec_csv: str, out: str) -> None:
    frame = pd.concat(
        {"oil": monthly_oil(oil_csv), "xom": monthly_xom(stock_csv), "opec": monthly_opec(opec_csv)},
        axis=1, sort=True,
    ).loc[START:END].dropna()

    if len(frame) != EXPECTED_MONTHS:
        raise ValueError(f"expected {EXPECTED_MONTHS} complete months, got {len(frame)}")

    level_corr = float(frame["oil"].corr(frame["xom"]))
    base = frame.iloc[0]
    indexed = (frame / base * 100).round(1)

    payload = {
        "window": [START, END],
        "months": len(frame),
        "check": {"level_corr_oil_xom_recreated": round(level_corr, 2),
                  "level_corr_oil_xom_paper": PAPER_LEVEL_CORR_OIL_XOM},
        "series": {
            "dates": [d.strftime("%Y-%m") for d in frame.index],
            "oil": indexed["oil"].tolist(),
            "xom": indexed["xom"].tolist(),
            "opec": indexed["opec"].tolist(),
            "oil_usd": frame["oil"].round(2).tolist(),
            "xom_usd": frame["xom"].round(2).tolist(),
        },
        "reported": {
            "stock_model_r2": 0.713,
            "stock_model_oil_coef": 0.353,
            "capex_model_r2": 0.039,
            "n_obs": 150,
            "capex_low_bn": 13.28,
            "capex_medium_bn": 11.80,
            "capex_high_bn": 18.21,
            "capex_diff_pct": 37.16,
            "ttest_t": -2.787,
            "ttest_p": 0.006,
            "lag_corr": [0.236, 0.295, 0.347],
            "return_corr": {"oil": 0.13, "opec": -0.05, "capex": 0.03},
        },
    }
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))
    print(f"ok  months={len(frame)}  level corr oil~xom recreated={level_corr:.3f} "
          f"(paper {PAPER_LEVEL_CORR_OIL_XOM})")


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    main(*sys.argv[1:])
