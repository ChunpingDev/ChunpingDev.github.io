"""Compact supervised lag model with frozen feature schema and temporal weights."""
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier
from .model import decode

def feature_columns(x,variant='compact'):
    cols=[c for c in x if c=='indicator' or c.startswith(('xi_','yp_'))]
    if variant=='compact':
        cols += [c for c in x if c.startswith('nc_') and ('_w90_' in c or '_w180_' in c) and
                 not any(k in c for k in ['_v','_reverse','_d1_','_d7_'])]
        cols += [c for c in x if c.startswith(('x_','y_')) and any(s in c for s in ['std','coverage','_d7','_d30'])]
    else:
        cols += [c for c in x if c.startswith(('nc_','x_','y_'))]
    return list(dict.fromkeys(cols))

def prepare(x,cols):
    z=x[cols].copy()
    if 'indicator' in z:z['indicator']=pd.Categorical(z.indicator,categories=['LIQ_PROD_DAILY','MAX_TUBING_PRES','OIL_PROD_DAILY','WATER_CUT','WH_TEMP'])
    return z

def fit_model(x,y,dates,variant='compact',halflife=0,iterations=650,ordinal=False):
    cols=feature_columns(x,variant);xx=prepare(x,cols)
    params=dict(n_estimators=iterations,learning_rate=.025,num_leaves=19,max_depth=6,
                min_child_samples=80,colsample_bytree=.9,reg_lambda=12.,n_jobs=3,
                random_state=20260919,verbosity=-1,deterministic=True,force_col_wise=True)
    w=np.ones(len(y)) if not halflife else .15+2.**(-(dates.max()-dates).dt.days.to_numpy()/halflife)
    w=w/w.mean()
    if ordinal:
        model=[]
        for cut in [0,1,2,3]:
            clf=LGBMClassifier(**params)
            clf.fit(xx,(np.asarray(y)<=cut).astype(int),sample_weight=w,categorical_feature=['indicator'])
            model.append(clf)
    else:
        model=LGBMClassifier(**params)
        model.fit(xx,np.minimum(y,4).astype(int),sample_weight=w,categorical_feature=['indicator'])
    return dict(model=model,cols=cols,short_rate=float(np.mean(np.asarray(y)<=3)),variant=variant,
                halflife=halflife,iterations=iterations,decision_weight=9.,long_value=4.,ordinal=ordinal)

def probabilities(model,x):
    xx=prepare(x,model['cols'])
    if model.get('ordinal',False):
        cdf=np.stack([m.predict_proba(xx)[:,1] for m in model['model']],axis=1)
        cdf=np.sort(cdf,axis=1)
        return np.diff(np.column_stack([np.zeros(len(cdf)),cdf,np.ones(len(cdf))]),axis=1)
    return model['model'].predict_proba(xx)

def predict(model,x):
    p=probabilities(model,x)
    return decode(p,np.full(len(p),model['long_value']),model['short_rate'],model['decision_weight'])
