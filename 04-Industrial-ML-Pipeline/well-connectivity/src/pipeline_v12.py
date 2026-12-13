"""Fixed V9 plus a causal response-alignment/transition expert."""
import joblib
import numpy as np
import pandas as pd
from .alignment_v12 import curve_bank, alignment_features, probabilities as aligned_probabilities
from .expert_v9 import probabilities as compact_probabilities
from .model import decode
from .pipeline_v3 import infer_probabilities as reference_probabilities
from .transfer_v7 import history_matrix, input_features, probabilities
from .wellpair_v4 import history_pair_features


def reference_hash(reference):
    return joblib.hash((reference.iloc[:, :4].astype(str), reference.OPTIMAL_LAG_DAYS.to_numpy(float)))


def infer(expert, compact, v7, base, requests, features, signals, config):
    if not (expert['cutoff'] == compact['cutoff'] == v7['cutoff'] == str(base['base']['history_cutoff'])):
        raise ValueError('Models must share the same frozen history cutoff')
    if reference_hash(v7['reference']) != expert['reference_hash']:
        raise ValueError('V12 curve bank does not match the frozen reference labels')
    inputs = input_features(features, v7['history_columns'])
    cut = np.full(len(requests), np.datetime64(v7['cutoff']))
    hx = history_matrix(requests, inputs, v7['reference'], v7['reference_inputs'], cut)
    signal = signals.copy()
    signal.columns = ['signal_' + c for c in signal]
    sx = history_pair_features(requests, signal, v7['reference'], v7['reference_signals'], cut)
    xx = pd.concat([hx, sx], axis=1)
    bp = reference_probabilities(base, requests, features)
    p9 = .75*(.5*bp+.5*probabilities(v7['expert'], xx))+.25*compact_probabilities(compact, xx)
    ax = alignment_features(requests, curve_bank(features), v7['reference'], expert['reference_curves'], cut)
    pnew = aligned_probabilities(expert, pd.concat([xx, ax], axis=1))
    mix = float(config['expert_mix'])
    p = (1-mix)*p9+mix*pnew
    q = decode(p, np.full(len(p), 4.), v7['short_rate'], float(config['decision_weight']))
    available = hx.h_last.notna().to_numpy()
    fallback = decode(bp, np.full(len(bp), 4.), base['base']['short_rate'], base['config']['decision_weight'])
    q[~available] = fallback[~available]
    return q
