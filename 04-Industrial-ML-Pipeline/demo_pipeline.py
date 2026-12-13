"""
Runnable Synthetic Benchmark for Industrial Time-Series & Graph ML Pipeline.
Uses Python standard library only so it executes out-of-the-box on any environment.
"""
from __future__ import annotations

import json
import math
import random
import statistics
from pathlib import Path


def generate_synthetic_wells(n_samples: int = 360, seed: int = 42) -> list[dict]:
    rng = random.Random(seed)
    rows = []
    prev_inj = 120.0
    for t in range(n_samples):
        inj_rate = 110.0 + 25.0 * math.sin(t / 14.0) + rng.gauss(0, 4.0)
        pressure = 18.5 + 0.08 * inj_rate + 0.03 * prev_inj + rng.gauss(0, 0.4)
        distance_weight = 0.65 + 0.25 * math.cos(t / 29.0)
        # Non-linear coupled response (simulating reservoir lag + stimulation decay)
        true_yield = (
            12.0
            + 0.42 * inj_rate * distance_weight
            + 0.18 * prev_inj
            + 1.8 * math.sin(pressure * 0.35)
            + rng.gauss(0, 1.8)
        )
        rows.append({
            "step": t,
            "inj_rate": inj_rate,
            "prev_inj": prev_inj,
            "pressure": pressure,
            "distance_weight": distance_weight,
            "target": true_yield,
        })
        prev_inj = 0.6 * inj_rate + 0.4 * prev_inj
    return rows


def fit_ols(xs: list[list[float]], ys: list[float]) -> list[float]:
    # Normal equations via Gaussian elimination for small feature sets
    d = len(xs[0])
    xtx = [[sum(row[i] * row[j] for row in xs) for j in range(d)] for i in range(d)]
    for i in range(d):
        xtx[i][i] += 1e-4  # ridge stability
    xty = [sum(row[i] * y for row, y in zip(xs, ys)) for i in range(d)]
    aug = [xtx[i] + [xty[i]] for i in range(d)]
    for i in range(d):
        piv = max(range(i, d), key=lambda r: abs(aug[r][i]))
        aug[i], aug[piv] = aug[piv], aug[i]
        div = aug[i][i] or 1e-9
        for j in range(i, d + 1):
            aug[i][j] /= div
        for r in range(d):
            if r != i:
                factor = aug[r][i]
                for j in range(i, d + 1):
                    aug[r][j] -= factor * aug[i][j]
    return [aug[i][d] for i in range(d)]


def predict_ols(xs: list[list[float]], weights: list[float]) -> list[float]:
    return [sum(x * w for x, w in zip(row, weights)) for row in xs]


def metrics(y_true: list[float], y_pred: list[float]) -> dict[str, float]:
    n = len(y_true)
    errs = [p - t for p, t in zip(y_pred, y_true)]
    rmse = math.sqrt(sum(e * e for e in errs) / n)
    mae = sum(abs(e) for e in errs) / n
    mean_y = statistics.mean(y_true)
    ss_tot = sum((t - mean_y) ** 2 for t in y_true) or 1e-9
    r2 = 1.0 - sum(e * e for e in errs) / ss_tot
    return {"rmse": round(rmse, 4), "mae": round(mae, 4), "r2": round(r2, 4)}


def main() -> None:
    data = generate_synthetic_wells()
    split = int(len(data) * 0.75)
    train, test = data[:split], data[split:]
    y_train = [r["target"] for r in train]
    y_test = [r["target"] for r in test]

    # 1. Baseline: raw features only
    f_base = lambda r: [1.0, r["inj_rate"], r["pressure"]]
    w_base = fit_ols([f_base(r) for r in train], y_train)
    p_base = predict_ols([f_base(r) for r in test], w_base)
    m_base = metrics(y_test, p_base)

    # 2. Physics-informed + Graph coupling features
    f_phys = lambda r: [
        1.0,
        r["inj_rate"],
        r["prev_inj"],
        r["inj_rate"] * r["distance_weight"],
        math.sin(r["pressure"] * 0.35),
    ]
    w_phys = fit_ols([f_phys(r) for r in train], y_train)
    p_phys = predict_ols([f_phys(r) for r in test], w_phys)
    m_phys = metrics(y_test, p_phys)

    # 3. Calibrated Residual Ensemble (blends physics model + lagged residual smoothing)
    p_ens = []
    running_bias = 0.0
    for i, pred in enumerate(p_phys):
        corrected = pred + 0.35 * running_bias
        p_ens.append(corrected)
        running_bias = 0.7 * running_bias + 0.3 * (y_test[i] - pred)
    m_ens = metrics(y_test, p_ens)

    report = {
        "dataset": {"samples": len(data), "train": len(train), "test": len(test)},
        "stages": {
            "baseline_raw": m_base,
            "physics_graph_features": m_phys,
            "calibrated_ensemble": m_ens,
        },
    }
    out_path = Path(__file__).with_name("demo_results.json")
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
