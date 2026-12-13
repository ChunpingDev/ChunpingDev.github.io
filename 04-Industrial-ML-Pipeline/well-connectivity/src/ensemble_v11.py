"""Frozen, per-request ensemble with CPU-only inference."""
import numpy as np
import pandas as pd
from scipy.special import erf,expit,softmax
from .expert_v9 import probabilities as compact_probabilities
from .pipeline_v3 import infer_probabilities as reference_probabilities
from .transfer_v7 import input_features,history_matrix,probabilities as role_probabilities
from .wellpair_v4 import history_pair_features
from .model import decode


def personal_probability(bundle,x,requests):
    a=x[bundle['columns']].to_numpy(float)
    a=np.where(np.isfinite(a),a,bundle['median'])
    a=np.clip(bundle['scaler'].transform(a),-6,6)
    a=np.clip(bundle['pca'].transform(a),-5,5)
    a=np.column_stack([np.ones(len(a)),a]);result=np.empty(len(a))
    req=requests.reset_index(drop=True)
    for key,z in req.groupby(['WELL_GROUP_NAME','PROD_INDICATOR']):
        rows=z.index.to_numpy();coef=bundle['models'][key[1]].coef_[0]
        coef=coef+bundle['personal'].get(key,np.zeros_like(coef))
        result[rows]=expit(a[rows]@coef)
    return result


def neural_probabilities(bundle,x):
    a=x[bundle['numeric']].to_numpy('float32');missing=~np.isfinite(a)
    a=np.where(missing,bundle['median'],a)
    a=bundle['transform'].transform(a)
    a=np.column_stack([a,missing,x.indicator.to_numpy()[:,None]==np.array(bundle['levels'])]).astype('float32')
    result=[]
    for state in bundle['states']:
        h=a
        for linear,norm in [('0','2'),('4','6')]:
            h=h@state[linear+'.weight'].T+state[linear+'.bias']
            h=.5*h*(1+erf(h/np.sqrt(np.float32(2.))))
            mean=h.mean(axis=1,keepdims=True);var=((h-mean)**2).mean(axis=1,keepdims=True)
            h=(h-mean)/np.sqrt(var+np.float32(1e-5))
            h=h*state[norm+'.weight']+state[norm+'.bias']
        logits=h@state['8.weight'].T+state['8.bias']
        result.append(softmax(logits,axis=1))
    return np.mean(result,axis=0)


def run_probabilities(bundle,x):
    xx=x[bundle['columns']].copy();xx['indicator']=xx.indicator.astype(str)
    return bundle['model'].predict_proba(xx)


def segment_only(p9,long_probability):
    conditional=p9[:,:4]/p9[:,:4].sum(axis=1,keepdims=True)
    return np.column_stack([conditional*(1-long_probability[:,None]),long_probability])


def infer(bundle,compact,v7,base,requests,features,signals,config):
    if config['recipe']=='diverse' and config.get('weights')!={'v9':.5,'run_balanced':.25,'personal_segment':.125,'neural_segment':.125}:
        raise ValueError('Configuration differs from the fixed ensemble recipe')
    cutoff=v7['cutoff']
    if any(z['cutoff']!=cutoff for z in [bundle,compact]) or cutoff!=str(base['base']['history_cutoff']):
        raise ValueError('Training cutoffs must agree')
    inputs=input_features(features,v7['history_columns'])
    cuts=np.full(len(requests),np.datetime64(cutoff))
    history=history_matrix(requests,inputs,v7['reference'],v7['reference_inputs'],cuts)
    sig=signals.copy();sig.columns=['signal_'+c for c in sig]
    sx=history_pair_features(requests,sig,v7['reference'],v7['reference_signals'],cuts)
    xx=pd.concat([history,sx],axis=1)
    bp=reference_probabilities(base,requests,features)
    p9=.375*bp+.375*role_probabilities(v7['expert'],xx)+.25*compact_probabilities(compact,xx)
    run=run_probabilities(bundle['run'],xx)
    if config['recipe']=='diverse':
        personal=segment_only(p9,personal_probability(bundle['personal'],xx,requests))
        neural=segment_only(p9,neural_probabilities(bundle['neural'],xx)[:,4])
        p=.5*p9+.25*run+.125*personal+.125*neural
    elif config['recipe']=='run_balanced':
        mix=float(config['run_mix']);p=(1-mix)*p9+mix*run
    else:raise ValueError('Unknown frozen recipe')
    pred=decode(p,np.full(len(p),4.),v7['short_rate'],float(config['decision_weight']))
    available=history.h_last.notna().to_numpy()
    fallback=decode(bp,np.full(len(bp),4.),base['base']['short_rate'],base['config']['decision_weight'])
    pred[~available]=fallback[~available]
    return pred
