import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier,LGBMRegressor
from .metric import decision

CAT=['group','indicator']

def prepare(x,categories):
    z=x.copy()
    for c in CAT:
        if c in z:z[c]=pd.Categorical(z[c],categories=categories[c])
    return z

def train(x,y,kind='full',seed=20260918,cache_dir=None):
    cache_file=None
    if cache_dir is not None:
        from pathlib import Path
        import joblib,hashlib
        directory=Path(cache_dir);directory.mkdir(parents=True,exist_ok=True)
        fingerprint=joblib.hash((x,y,kind,seed,Path(__file__).read_bytes()))
        cache_file=directory/f'{kind}_{fingerprint}.joblib'
        if cache_file.is_file():
            print('Reusing verified training cache',kind,flush=True)
            return joblib.load(cache_file)
    if kind in ['blend','hybrid']:
        a=train(x,y,'full' if kind=='blend' else 'blend',seed,cache_dir)
        b=train(x,y,'cat' if kind=='blend' else 'portable',seed,cache_dir)
        model=dict(kind=kind,models=[a,b],short_rate=a['short_rate'],seed=seed,
                   cols=a['cols'],categories=a['categories'])
        if cache_file is not None:joblib.dump(model,cache_file,compress=3)
        return model
    cols=[c for c in x if kind!='baseline' or not c.startswith('cc_')]
    if kind=='portable':
        cols=[c for c in x if c.startswith(('cc_','x_','y_')) or c in ['indicator','n_wells']]
    cats=[c for c in CAT if c in cols]
    categories={c:sorted(x[c].unique()) for c in cats}
    xx=prepare(x[cols],categories)
    print(f'Fitting {kind}: {len(y)} rows, {len(cols)} features',flush=True)
    params=dict(n_estimators=450,learning_rate=.035,num_leaves=23,max_depth=6,
                min_child_samples=75,colsample_bytree=.85,subsample=.85,subsample_freq=1,
                reg_lambda=8.,random_state=seed,n_jobs=4,verbosity=-1,deterministic=True,
                force_col_wise=True)
    if kind=='cat':
        from catboost import CatBoostClassifier
        clf=CatBoostClassifier(iterations=650,learning_rate=.05,depth=6,l2_leaf_reg=12,
            loss_function='MultiClass',random_seed=seed,thread_count=4,verbose=100,
            allow_writing_files=False)
        clf.fit(xx,np.minimum(y,4).astype(int),cat_features=cats)
    else:
        clf=LGBMClassifier(**params)
        clf.fit(xx,np.minimum(y,4).astype(int),categorical_feature=cats)
    reg=LGBMRegressor(objective='regression_l1',**params)
    long=np.asarray(y)>3
    reg.fit(xx.loc[long],np.asarray(y)[long],categorical_feature=cats)
    model=dict(clf=clf,reg=reg,cols=cols,categories=categories,short_rate=float(np.mean(np.asarray(y)<=3)),kind=kind,seed=seed)
    if cache_file is not None:joblib.dump(model,cache_file,compress=3)
    return model

def raw_predict(model,x):
    if model['kind'] in ['blend','hybrid']:
        a,ar=raw_predict(model['models'][0],x);b,br=raw_predict(model['models'][1],x)
        return .5*(a+b),.5*(ar+br)
    xx=prepare(x[model['cols']],model['categories'])
    cx=xx.copy()
    if model['kind']=='cat':
        for c in CAT:cx[c]=x[c].astype(str)
    return model['clf'].predict_proba(cx),np.clip(model['reg'].predict(xx),4,45)

def decode(prob,long_pred,short_rate,weight=9.):
    # 0..3 conditional probabilities plus a continuous long-segment point estimate.
    p=np.zeros((len(prob),46))
    p[:,:4]=prob[:,:4]
    lo=np.floor(long_pred).astype(int);hi=np.minimum(45,lo+1)
    rows=np.arange(len(prob));fraction=long_pred-lo
    p[rows,lo]+=prob[:,4]*(1-fraction)
    p[rows,hi]+=prob[:,4]*fraction
    return decision(p,short_rate,short_weight=weight)
