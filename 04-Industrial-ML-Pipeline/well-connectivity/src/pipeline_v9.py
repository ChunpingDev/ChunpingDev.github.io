"""Fixed per-sample blend of V7-A and a group-balanced compact expert."""
import numpy as np
import pandas as pd

from .expert_v9 import probabilities as compact_probabilities
from .model import decode
from .pipeline_v3 import infer_probabilities as reference_probabilities
from .transfer_v7 import history_matrix, input_features, probabilities
from .wellpair_v4 import history_pair_features


def infer(compact, v7, base, requests, features, signals, config):
    if compact['cutoff'] != v7['cutoff'] or v7['cutoff'] != str(base['base']['history_cutoff']):
        raise ValueError('All models must share the same frozen history cutoff')
    inputs = input_features(features, v7['history_columns'])
    cutoff = np.full(len(requests), np.datetime64(v7['cutoff']))
    history = history_matrix(requests, inputs, v7['reference'], v7['reference_inputs'], cutoff)
    signal = signals.copy()
    signal.columns = ['signal_' + c for c in signal]
    sx = history_pair_features(requests, signal, v7['reference'], v7['reference_signals'], cutoff)
    xx = pd.concat([history, sx], axis=1)
    bp = reference_probabilities(base, requests, features)
    p7 = .5 * bp + .5 * probabilities(v7['expert'], xx)
    mix = float(config['compact_mix'])
    p = (1-mix)*p7 + mix*compact_probabilities(compact, xx)
    result = decode(p, np.full(len(p), 4.), v7['short_rate'], float(config['decision_weight']))
    available = history.h_last.notna().to_numpy()
    fallback = decode(bp, np.full(len(bp), 4.), base['base']['short_rate'], base['config']['decision_weight'])
    result[~available] = fallback[~available]
    return result
