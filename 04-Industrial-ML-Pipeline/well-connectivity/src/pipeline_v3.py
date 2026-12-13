"""Version three: an independently trained expert for conditional short lags."""
from pathlib import Path
import numpy as np
import pandas as pd
import joblib
from .pipeline_v2 import all_features,train_bundle as train_v2
from .history_v2 import history_features
from .short_v3 import feature_matrix,training_matrix,train_expert,probabilities
from .model import raw_predict,decode


def combine(base,expert,segment_weight,short_weight):
    """Mix segment and conditional-short probabilities separately."""
    if not 0<=segment_weight<=1 or not 0<=short_weight<=1:raise ValueError('Invalid mixing weights')
    p=np.empty_like(base)
    p[:,4]=(1-segment_weight)*base[:,4]+segment_weight*expert[:,4]
    bs=base[:,:4]/np.maximum(base[:,:4].sum(axis=1,keepdims=True),1e-12)
    hs=expert[:,:4]/np.maximum(expert[:,:4].sum(axis=1,keepdims=True),1e-12)
    p[:,:4]=((1-short_weight)*bs+short_weight*hs)*(1-p[:,4,None])
    return p


def train_bundle(data_dir,config,output,base_model=None,features=None,labels=None):
    labels=pd.read_csv(Path(data_dir)/'train/optimal_lag_days.csv') if labels is None else labels.reset_index(drop=True)
    y=labels.OPTIMAL_LAG_DAYS
    if y.isna().any() or not y.between(0,45).all() or (y!=y.round()).any():raise ValueError('Invalid training labels')
    features=all_features(data_dir,labels) if features is None else features.reset_index(drop=True)
    if base_model is None:
        base=train_v2(data_dir,config['base_config'],Path(output).parent/'v3_base_training.joblib',features=features,labels=labels)
    else:
        base=joblib.load(base_model)
        pd.testing.assert_frame_equal(base['history_labels'].reset_index(drop=True),labels)
    columns=config['base_config']['history_columns']
    x,yy=training_matrix(labels,features,columns,config['profile'])
    expert=train_expert(x,yy,config['expert_kind'])
    bundle={'version':3,'base':base,'expert':expert,'config':config}
    Path(output).parent.mkdir(parents=True,exist_ok=True);joblib.dump(bundle,output,compress=3)
    return bundle


def infer_probabilities(bundle,requests,features):
    base=bundle['base'];config=bundle['config'];columns=base['config']['history_columns']
    dates=pd.to_datetime(requests.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    cutoff=np.full(len(requests),np.datetime64(base['history_cutoff']))
    if np.any(dates<=cutoff):raise ValueError('Prediction dates must follow the training label cutoff')
    hx=history_features(requests,features,base['history_labels'],base['history_features'],cutoff,columns)
    legacy,_=raw_predict(base['legacy'],features)
    history=base['history']['clf'].predict_proba(hx)
    w=base['config']['weights'];prob=w['legacy']*legacy+w['history']*history
    xx=feature_matrix(requests,features,base['history_labels'],base['history_features'],cutoff,columns,config['profile'])
    hp=probabilities(bundle['expert'],xx)
    if hp.shape[1]==4:hp=np.column_stack([hp,np.zeros(len(hp))])
    mixed=combine(prob,hp,config['segment_weight'],config['short_weight'])
    mixed[hx.history_0.isna()]=prob[hx.history_0.isna()]
    return mixed


def infer(bundle,requests,features):
    p=infer_probabilities(bundle,requests,features)
    return decode(p,np.full(len(p),4.),bundle['base']['short_rate'],bundle['config']['decision_weight'])
