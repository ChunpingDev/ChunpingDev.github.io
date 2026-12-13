# Industrial Time-Series & Graph ML Pipeline

Production-oriented machine learning pipelines for **inter-well connectivity inference** and **post-stimulation production forecasting**, sanitized for portfolio demonstration.

## Structure

- `well-connectivity/src/` — Multi-stage time-series & graph modeling pipeline (`pipeline_v13.py`, `curve_cnn_v13.py`, `graph_v11.py`, `ensemble_v11.py`, `calibration_v10.py`, `features_v8.py`).
- `fracturing-yield/` — Reproducible training, validation, and inference suite (`train.py`, `predict.py`, `checks.py`, `config.json`).
- `demo_pipeline.py` — Zero-dependency synthetic benchmark demonstrating baseline vs. physics-informed graph features vs. calibrated residual ensemble.
- `index.html` — Interactive technical case study and architecture walkthrough.

## Run Synthetic Benchmark

```powershell
python demo_pipeline.py
```

Outputs RMSE, MAE, and R² across all three modeling stages to stdout and `demo_results.json`.
