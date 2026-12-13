"""V8 deployment: corrected well-purpose dynamics plus the fixed V7 expert."""
import json
from pathlib import Path
import numpy as np
import pandas as pd
from .features_v8 import corrected_inputs
from .pipeline_v2 import all_features
from .pipeline_v3 import infer_probabilities as reference_probabilities
from .signals_v7 import build_signals
from .transfer_v7 import history_matrix, probabilities
from .wellpair_v4 import history_pair_features
from .model import decode


def infer(bundle, base, data_dir, requests, config):
    columns = bundle['history_columns']
    inputs = corrected_inputs(data_dir, requests, columns, verbose=True)
    signals = build_signals(data_dir, requests, verbose=True)
    signals.columns = ['signal_' + c for c in signals]
    cutoff = np.full(len(requests), np.datetime64(bundle['cutoff']))
    hist = history_matrix(requests, inputs, bundle['reference'], bundle['reference_inputs'], cutoff)
    pair = history_pair_features(requests, signals, bundle['reference'], bundle['reference_signals'], cutoff)
    expert_input = pd.concat([hist, pair], axis=1)
    ep = probabilities(bundle['expert'], expert_input)
    raw = all_features(data_dir, requests)
    bp = reference_probabilities(base, requests, raw)
    available = hist.h_last.notna().to_numpy()
    mix = float(config['expert_mix'])
    p = (1.0 - mix) * bp + mix * ep
    p[~available] = bp[~available]
    pred = decode(p, np.full(len(p), 4.0), bundle['short_rate'], float(config['decision_weight']))
    reference = decode(bp, np.full(len(bp), 4.0), base['base']['short_rate'], base['config']['decision_weight'])
    pred[~available] = reference[~available]
    return pred
