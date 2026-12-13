"""Metadata-aware response expert blended with the frozen V3 reference."""
import numpy as np
import pandas as pd
from .pipeline_v3 import infer_probabilities as reference_probabilities
from .transfer_v7 import input_features, history_matrix, probabilities
from .signals_v7 import build_signals
from .wellpair_v4 import history_pair_features
from .model import decode


def freeze_feature_banks(reference, *banks):
    """Keep only inputs that inference can address at the fixed final origin.

    All label history remains intact. Older input rows are never selected by a
    request after the training origin, so setting them to NaN is lossless and
    makes the archive much smaller.
    """
    ref=reference.reset_index(drop=True).copy()
    ref['_date']=pd.to_datetime(ref.PROD_DATE,format='mixed')
    latest=ref.sort_values('_date').groupby(['WELL_GROUP_NAME','PROD_INDICATOR'],sort=False).tail(1).index
    keep=np.zeros(len(ref),bool);keep[latest]=True
    result=[]
    for bank in banks:
        if len(bank)!=len(ref):raise ValueError('Feature bank alignment error')
        b=bank.reset_index(drop=True).copy();b.loc[~keep,:]=np.nan;result.append(b)
    return result


def infer_probabilities(bundle, base, requests, features, signals):
    inputs=input_features(features,bundle['history_columns'])
    cutoff=np.full(len(requests),np.datetime64(bundle['cutoff']))
    history=history_matrix(requests,inputs,bundle['reference'],bundle['reference_inputs'],cutoff)
    signals=signals.copy()
    signals.columns=['signal_'+c for c in signals]
    sx=history_pair_features(requests,signals,bundle['reference'],bundle['reference_signals'],cutoff)
    xx=pd.concat([history,sx],axis=1)
    pp=probabilities(bundle['expert'],xx)
    bp=reference_probabilities(base,requests,features)
    available=history.h_last.notna().to_numpy()
    return bp,pp,available


def infer(bundle,base,requests,features,signals,config):
    bp,pp,available=infer_probabilities(bundle,base,requests,features,signals)
    mix=float(config['expert_mix'])
    p=(1-mix)*bp+mix*pp
    p[~available]=bp[~available]
    pred=decode(p,np.full(len(p),4.),bundle['short_rate'],float(config['decision_weight']))
    # Preserve the original reference decision for entirely unknown histories.
    reference=decode(bp,np.full(len(bp),4.),base['base']['short_rate'],base['config']['decision_weight'])
    pred[~available]=reference[~available]
    return pred
