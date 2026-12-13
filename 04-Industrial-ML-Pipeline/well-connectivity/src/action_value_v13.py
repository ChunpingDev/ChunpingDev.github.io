"""Shared action-conditioned expected-loss differences for the official metric."""
import numpy as np,pandas as pd
from .alignment_v12 import CURVE_PREFIXES


def action_cost(rate,weight=9.):
    v=np.arange(5)
    scale=np.where(v<4,weight/rate,.2/(1-rate))
    return scale[:,None]*abs(v[:,None]-v[None,:])+60*((v[:,None]<4)!=(v[None,:]<4))


def pair_features(x,columns,curves):
    bank=curves.to_numpy('float32') if hasattr(curves,'to_numpy') else np.asarray(curves,dtype='float32')
    profiles=bank.reshape(len(x),len(CURVE_PREFIXES),46)
    parts=[]
    state=x.h_last.to_numpy(float)
    for a in range(4):
        z=x[columns].copy()
        z['action_pair']=f'{a}_to_{a+1}'
        z['left_matches_previous']=(state==a).astype('float32')
        z['right_matches_previous']=(state==a+1).astype('float32')
        z['left_state_distance']=abs(state-a)
        z['right_state_distance']=abs(state-a-1)
        for j,prefix in enumerate(CURVE_PREFIXES):
            c=profiles[:,j,:];v=abs(c);s=v.std(axis=1)+.02
            left=v[:,a]
            right=v[:,a+1] if a<3 else v[:,4:].max(axis=1)
            name='candidate_'+prefix.removesuffix('_l')
            z[name+'_left_relative']=(left-v.mean(axis=1))/s
            z[name+'_right_relative']=(right-v.mean(axis=1))/s
            z[name+'_evidence_difference']=(right-left)/s
        parts.append(z)
    result=pd.concat(parts,ignore_index=True)
    for c in ['indicator','previous_state','action_pair']:result[c]=result[c].astype(str)
    return result


def fit_action(x,y,columns,curves,seed=20261007):
    from catboost import CatBoostRegressor
    rate=float(np.mean(y<=3));cost=action_cost(rate)
    label=np.minimum(y,4).astype(int)
    differences=np.diff(cost[label],axis=1)
    scales=np.mean(abs(differences),axis=0)
    target=(differences/scales).T.reshape(-1)
    sizes=x.groupby('group',observed=True).group.transform('size').to_numpy(float)
    w=1/np.sqrt(sizes);w/=w.mean()
    xx=pair_features(x,columns,curves)
    model=CatBoostRegressor(iterations=1000,depth=5,learning_rate=.045,l2_leaf_reg=50,
        loss_function='RMSE',task_type='GPU',devices='0',gpu_ram_part=.55,
        thread_count=4,random_seed=seed,verbose=500,allow_writing_files=False)
    model.fit(xx,target,cat_features=['indicator','previous_state','action_pair'],sample_weight=np.tile(w,4))
    return dict(kind='action_value',model=model,columns=columns,scales=scales,
                short_rate=rate,seed=seed,decision_weight=9.)


def risk_values(bundle,x,curves):
    xx=pair_features(x,bundle['columns'],curves)
    delta=bundle['model'].predict(xx).reshape(4,len(x)).T*bundle['scales']
    return np.column_stack([np.zeros(len(x)),np.cumsum(delta,axis=1)])


def choose(bundle,x,curves,base_probabilities,mix=.5):
    base=base_probabilities@action_cost(bundle['short_rate'],bundle['decision_weight'])
    base-=base[:,:1]
    risk=(1-mix)*base+mix*risk_values(bundle,x,curves)
    if not np.isfinite(risk).all():raise ValueError('Nonfinite action risks')
    return np.argmin(risk,axis=1).astype(int),risk
