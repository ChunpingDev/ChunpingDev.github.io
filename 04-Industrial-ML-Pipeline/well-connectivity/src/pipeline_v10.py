"""Separate segment prediction from the established V9 short-lag distribution."""
import numpy as np
import pandas as pd
from .expert_v9 import probabilities as compact_probabilities
from .expert_v10 import probabilities as specialist_probabilities
from .model import decode
from .pipeline_v3 import infer_probabilities as reference_probabilities
from .transfer_v7 import input_features,history_matrix,probabilities as role_probabilities
from .wellpair_v4 import history_pair_features


def infer(expert,v9,v7,base,requests,features,signals,config):
    if len({str(expert['cutoff']),str(v9['cutoff']),str(v7['cutoff']),str(base['base']['history_cutoff'])})!=1:
        raise ValueError('Forecast origins must agree')
    cutoff=np.full(len(requests),np.datetime64(v7['cutoff']))
    inputs=input_features(features,v7['history_columns'])
    hx=history_matrix(requests,inputs,v7['reference'],v7['reference_inputs'],cutoff)
    signal=signals.copy();signal.columns=['signal_'+c for c in signal]
    sx=history_pair_features(requests,signal,v7['reference'],v7['reference_signals'],cutoff)
    xx=pd.concat([hx,sx],axis=1)
    bp=reference_probabilities(base,requests,features)
    p9=.375*bp+.375*role_probabilities(v7['expert'],xx)+.25*compact_probabilities(v9,xx)
    new=specialist_probabilities(expert,xx)
    alpha=float(config['segment_mix'])
    long_probability=(1-alpha)*p9[:,4]+alpha*new[:,4]
    p=np.column_stack([p9[:,:4]/p9[:,:4].sum(axis=1,keepdims=True)*(1-long_probability[:,None]),long_probability])
    q=decode(p,np.full(len(p),4.),v7['short_rate'],float(config['decision_weight']))
    known=hx.h_last.notna().to_numpy()
    fallback=decode(bp,np.full(len(bp),4.),base['base']['short_rate'],base['config']['decision_weight'])
    q[~known]=fallback[~known]
    return q
