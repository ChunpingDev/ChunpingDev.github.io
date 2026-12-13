"""Version-two reproducible pipeline and model bundle."""
from pathlib import Path
import json
import numpy as np,pandas as pd,joblib
from .features import build_features
from .features_v2 import build_extra
from .history_v2 import train_history,history_features
from .model import train,raw_predict,decode

def all_features(data_dir,requests):
    return pd.concat([build_features(data_dir,requests,verbose=True),build_extra(data_dir,requests,verbose=True)],axis=1)

def train_bundle(data_dir,config,output,legacy_model=None,features=None,labels=None):
    labels=pd.read_csv(Path(data_dir)/'train/optimal_lag_days.csv') if labels is None else labels.reset_index(drop=True)
    y=labels.OPTIMAL_LAG_DAYS
    if y.isna().any() or not y.between(0,45).all() or (y!=y.round()).any():raise ValueError('Invalid training labels')
    features=all_features(data_dir,labels) if features is None else features.reset_index(drop=True)
    if legacy_model is None:
        legacy_model=train(features[[c for c in features if not c.startswith(('nc_','xi_','yp_'))]],
                           y.astype(int),'hybrid',seed=20260918,cache_dir=Path(output).parent/'.legacy_training_cache')
    else:legacy_model=joblib.load(legacy_model)
    history=train_history(labels,features,config['history_columns'])
    bank_features=features[config['history_columns']].copy()
    bundle={'version':2,'config':config,'legacy':legacy_model,'history':history,
            'history_labels':labels,'history_features':bank_features,'short_rate':float((y<=3).mean()),
            'history_cutoff':str(pd.to_datetime(labels.PROD_DATE,format='mixed').max().date())}
    Path(output).parent.mkdir(parents=True,exist_ok=True);joblib.dump(bundle,output,compress=3)
    return bundle

def infer(bundle,requests,features):
    p,_=raw_predict(bundle['legacy'],features)
    cutoff=np.full(len(requests),np.datetime64(bundle['history_cutoff']))
    dates=pd.to_datetime(requests.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    if (dates<=cutoff).any():raise ValueError('Inference dates must follow the training label cutoff')
    hx=history_features(requests,features,bundle['history_labels'],bundle['history_features'],cutoff,bundle['config']['history_columns'])
    hp=bundle['history']['clf'].predict_proba(hx)
    weights=bundle['config']['weights'];prob=weights['legacy']*p+weights['history']*hp
    return decode(prob,np.full(len(prob),bundle['config']['long_value']),bundle['short_rate'],bundle['config']['decision_weight'])
