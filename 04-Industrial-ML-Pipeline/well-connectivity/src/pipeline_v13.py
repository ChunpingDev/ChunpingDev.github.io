"""Fixed V12 backbone plus a V13 structural expert; each request is causal."""
import numpy as np,pandas as pd
from .alignment_v12 import alignment_features,curve_bank,probabilities as transition_probabilities
from .expert_v9 import probabilities as compact_probabilities
from .transfer_v7 import input_features,history_matrix,probabilities as role_probabilities
from .wellpair_v4 import history_pair_features
from .pipeline_v3 import infer_probabilities as reference_probabilities
from .pipeline_v12 import reference_hash
from .model import decode
from .metric import decision


def infer(expert,v12,v9,v7,base,requests,features,signals,config,context=None):
    cutstr=v7['cutoff']
    if not (expert['cutoff']==v12['cutoff']==v9['cutoff']==cutstr==str(base['base']['history_cutoff'])):
        raise ValueError('All history cutoffs must agree')
    if reference_hash(v7['reference'])!=expert['reference_hash']:
        raise ValueError('V13 reference mismatch')
    cut=np.full(len(requests),np.datetime64(cutstr))
    inputs=input_features(features,v7['history_columns'])
    hx=history_matrix(requests,inputs,v7['reference'],v7['reference_inputs'],cut)
    signals=signals.copy();signals.columns=['signal_'+c for c in signals]
    sx=history_pair_features(requests,signals,v7['reference'],v7['reference_signals'],cut)
    xx=pd.concat([hx,sx],axis=1)
    bp=reference_probabilities(base,requests,features)
    p9=.75*(.5*bp+.5*role_probabilities(v7['expert'],xx))+.25*compact_probabilities(v9,xx)
    curves=curve_bank(features)
    ax=alignment_features(requests,curves,v7['reference'],v12['reference_curves'],cut)
    joint=pd.concat([xx,ax],axis=1)
    p12=.5*p9+.5*transition_probabilities(v12,joint)
    if expert['kind']=='long_distribution':
        from .distribution_v13 import full_probabilities
        p=full_probabilities(expert,joint,p12)
        q=decision(p,v7['short_rate'],short_weight=float(config['decision_weight']))
    elif expert['kind']=='action_value':
        from .action_value_v13 import choose
        q,_=choose(expert,joint,curves,p12,mix=float(config['expert_mix']))
    elif expert['kind'] in ['multichannel','segment_switch']:
        from .multichannel_v13 import probabilities
        if context is None:raise ValueError('Multichannel measurements required')
        anchors=expert['anchor_columns']
        cx=history_pair_features(requests,context[anchors],v7['reference'],expert['reference_context'],cut).filter(like='anchor_delta_')
        inputs=pd.concat([joint,context,cx],axis=1)
        if expert['kind']=='multichannel':pc=probabilities(expert,inputs)
        else:
            from .segment_switch_v13 import probabilities as switch_probabilities
            pc=switch_probabilities(expert,inputs,p12)
        mix=float(config['expert_mix'])
        q=decode((1-mix)*p12+mix*pc,np.full(len(pc),4.),v7['short_rate'],float(config['decision_weight']))
    elif expert['kind']=='curve_cnn':
        from .curve_cnn_v13 import curve_tensor,probabilities
        tensor=curve_tensor(requests,curves,v7['reference'],expert['reference_curves'],cut)
        pc=probabilities(expert,joint,tensor)
        mix=float(config['expert_mix'])
        q=decode((1-mix)*p12+mix*pc,np.full(len(pc),4.),v7['short_rate'],float(config['decision_weight']))
    else:raise ValueError(expert['kind'])
    available=hx.h_last.notna().to_numpy()
    fallback=decode(bp,np.full(len(bp),4.),base['base']['short_rate'],base['config']['decision_weight'])
    q[~available]=fallback[~available]
    return q
