"""Frozen-history experts with normalized correlation profiles."""
import numpy as np
import pandas as pd
from .history_v2 import history_features
from .short_v3 import short_profiles


def curve_features(features):
    out={}
    for prefix in [f'cc_s1_w{w}_l' for w in [30,60,90,180]]+[f'cc_fftr_w{w}_l' for w in [60,90,120]]:
        a=features[[prefix+str(i) for i in range(46)]].to_numpy(float)
        for absolute in [False,True]:
            v=np.abs(a) if absolute else a
            scale=np.nanstd(v,axis=1)+.01
            name=prefix+('abs_' if absolute else 'signed_')
            for lo,hi in [(0,4),(4,10),(10,20),(20,30),(30,46)]:
                part=v[:,lo:hi];out[name+f'max{lo}']=np.nanmax(part,axis=1)
                out[name+f'rel{lo}']=(np.nanmax(part,axis=1)-np.nanmean(v,axis=1))/scale
            for lag in [1,2,3,6,10,15,20,30,45]:
                out[name+f'delta{lag}']=(v[:,lag]-v[:,0])/scale
    return pd.DataFrame(out,dtype='float32')


def feature_matrix(requests,features,reference,reference_features,cutoffs,columns):
    req=requests.reset_index(drop=True);ref=reference.reset_index(drop=True)
    dates=pd.to_datetime(req.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    cut=np.asarray(cutoffs,dtype='datetime64[D]')
    if (cut>=dates).any():raise ValueError('Label cutoff must precede request date')
    x=history_features(req,features,ref,reference_features,cut,columns)
    x=pd.concat([x,short_profiles(features),curve_features(features)],axis=1)
    # A normalized state change is less sensitive to well production scale.
    for c in columns:
        if c!='indicator' and c.startswith(('x_','y_')):
            anchor=x[c]-x['change_'+c]
            x['relative_'+c]=x['change_'+c]/(abs(anchor)+abs(x[c])+1.)
    x['group']=req.WELL_GROUP_NAME.astype(str)
    return x.replace([np.inf,-np.inf],np.nan)


def training_matrix(requests,features,columns):
    dates=pd.to_datetime(requests.PROD_DATE,format='mixed');xs=[]
    for horizon in [14,45,90]:
        xs.append(feature_matrix(requests,features,requests,features,dates-pd.Timedelta(days=horizon),columns))
    return pd.concat(xs,ignore_index=True),np.tile(requests.OPTIMAL_LAG_DAYS.to_numpy(int),3)


def fit_model(x,y,kind):
    cols=list(x);categories={c:sorted(x[c].astype(str).unique()) for c in ['group','indicator'] if c in x}
    xx=prepare(x,kind,categories)
    if kind.startswith('cat'):
        from catboost import CatBoostClassifier
        gpu=dict(task_type='GPU',devices='0',gpu_ram_part=.7,border_count=128) if kind.startswith('cat_gpu') else {}
        model=CatBoostClassifier(iterations=900,depth=6,learning_rate=.045,l2_leaf_reg=20,
            loss_function='MultiClass',random_seed=20260921,thread_count=4,verbose=150,
            allow_writing_files=False,**gpu)
        if kind.endswith('_short'):
            mask=y<=3;model.fit(xx.loc[mask],y[mask],cat_features=list(categories))
        else:model.fit(xx,np.minimum(y,4),cat_features=list(categories))
    elif kind in ['binary','dart']:
        from lightgbm import LGBMClassifier
        model=LGBMClassifier(n_estimators=850 if kind=='binary' else 500,learning_rate=.035,
            num_leaves=23,max_depth=6,min_child_samples=150,colsample_bytree=.8,
            reg_lambda=20,n_jobs=4,random_state=20260921,verbosity=-1,deterministic=True,
            force_col_wise=True,boosting_type='gbdt' if kind=='binary' else 'dart')
        model.fit(xx,(y>3).astype(int),categorical_feature=list(categories))
    else:raise ValueError(kind)
    return dict(kind=kind,model=model,columns=cols,categories=categories,short_rate=float(np.mean(y<=3)))


def prepare(x,kind,categories):
    x=x.copy()
    for c,levels in categories.items():
        x[c]=x[c].astype(str) if kind.startswith('cat') else pd.Categorical(x[c].astype(str),categories=levels)
    if kind.startswith('cat'):
        cols=[c for c in x if c not in categories];x[cols]=x[cols].fillna(-99999.)
    return x


def probabilities(model,x):
    return model['model'].predict_proba(prepare(x[model['columns']],model['kind'],model['categories']))
