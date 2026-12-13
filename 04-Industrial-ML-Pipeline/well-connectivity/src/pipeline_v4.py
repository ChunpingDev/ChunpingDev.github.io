"""Version four: frozen V3 probabilities plus a separately validated expert."""
import numpy as np
import pandas as pd
from .pipeline_v3 import infer_probabilities as base_probabilities,combine
from .expert_v4 import feature_matrix,probabilities
from .wellpair_v4 import history_pair_features
from .model import decode


def infer_probabilities(bundle,requests,features,pair_features=None):
    base=bundle['base'];history=base['base'];cfg=bundle['config']
    p=base_probabilities(base,requests,features)
    cut=np.full(len(requests),np.datetime64(history['history_cutoff']))
    x=feature_matrix(requests,features,history['history_labels'],history['history_features'],cut,history['config']['history_columns'])
    available=x.history_0.notna().to_numpy()
    if cfg['use_pair']:
        if pair_features is None:raise ValueError('Pair features required')
        px=history_pair_features(requests,pair_features,history['history_labels'],bundle['pair_history'],cut)
        x=pd.concat([x,px],axis=1)
    ep=probabilities(bundle['expert'],x)
    if ep.shape[1]==2:
        ep=np.column_stack([p[:,:4]/np.maximum(p[:,:4].sum(axis=1,keepdims=True),1e-12)*(1-ep[:,1,None]),ep[:,1]])
    mixed=combine(p,ep,cfg['segment_mix'],cfg['short_mix'])
    mixed[~available]=p[~available]
    return mixed


def infer(bundle,requests,features,pair_features=None):
    p=infer_probabilities(bundle,requests,features,pair_features)
    return decode(p,np.full(len(p),4.),bundle['base']['base']['short_rate'],9.)
