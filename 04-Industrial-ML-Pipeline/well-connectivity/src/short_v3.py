"""Conditional short-lag experts trained without extra label-history features."""
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier
from .history_v2 import history_features


def short_profiles(features):
    """Resolve small-lag curve shapes, which broad importance selection can miss."""
    families=[(f'cc_s1_w{w}_l',f'pear1_{w}') for w in [30,60,90,180]]
    families += [(f'cc_fftr_w{w}_l',f'truncated{w}') for w in [60,90,120]]
    families += [(f'nc_{fill}_s{s}_w90_v',f'cov{fill}{s}') for fill in ['ffill','zero'] for s in [1,7,15]]
    data={}
    for prefix,name in families:
        a=features[[prefix+str(i) for i in range(7)]].to_numpy(float)
        valid=np.isfinite(a).all(axis=1);safe=np.where(np.isfinite(a),a,0)
        for absolute in [False,True]:
            v=np.abs(safe) if absolute else safe
            scale=np.std(v,axis=1)+.005
            for i in range(1,7):
                value=(v[:,i]-v[:,0])/scale;value[~valid]=np.nan
                data[f'profile_{name}_{int(absolute)}_diff{i}']=value.astype('float32')
            peak=np.argmax(v[:,:4],axis=1).astype(float);peak[~valid]=np.nan
            data[f'profile_{name}_{int(absolute)}_bestshort']=peak.astype('float32')
    return pd.DataFrame(data)


def feature_matrix(requests,features,reference,reference_features,cutoffs,columns,profile=False):
    h=history_features(requests,features,reference,reference_features,cutoffs,columns)
    return pd.concat([h,short_profiles(features)],axis=1) if profile else h


def training_matrix(requests,features,columns,profile=False):
    dates=pd.to_datetime(requests.PROD_DATE,format='mixed')
    # Drop long-target rows after building history: their known past labels remain valid inputs.
    short=requests.OPTIMAL_LAG_DAYS.to_numpy()<=3;xs=[]
    for horizon in [7,30,90]:
        xs.append(feature_matrix(requests,features,requests,features,dates-pd.Timedelta(days=horizon),columns,profile).loc[short])
    return pd.concat(xs,ignore_index=True),np.tile(requests.OPTIMAL_LAG_DAYS.to_numpy(int)[short],3)


def train_expert(x,y,kind):
    params=dict(n_estimators=600,learning_rate=.03,num_leaves=23,max_depth=6,min_child_samples=120,
                colsample_bytree=.85,reg_lambda=15.,n_jobs=3,random_state=20260920,verbosity=-1,
                deterministic=True,force_col_wise=True)
    if kind=='simple':return {'kind':kind,'clf':LGBMClassifier(**params).fit(x,y,categorical_feature=['indicator'])}
    if kind=='ordinal':
        models=[LGBMClassifier(**params).fit(x,(y<=c).astype(int),categorical_feature=['indicator']) for c in [0,1,2]]
        return {'kind':kind,'models':models}
    raise ValueError(kind)


def probabilities(model,x):
    if model['kind']=='simple':return model['clf'].predict_proba(x)
    cdf=np.sort(np.column_stack([m.predict_proba(x)[:,1] for m in model['models']]),axis=1)
    return np.diff(np.column_stack([np.zeros(len(x)),cdf,np.ones(len(x))]),axis=1)
