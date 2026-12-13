"""Frozen label history with explicit forecast horizons; all anchors precede cutoff."""
import numpy as np,pandas as pd
from lightgbm import LGBMClassifier
from .model import decode

def history_features(requests,features,reference,reference_features,cutoffs,columns):
    req=requests.reset_index(drop=True);ref=reference.reset_index(drop=True)
    dates=pd.to_datetime(req.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    rd=pd.to_datetime(ref.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    cut=np.asarray(cutoffs,dtype='datetime64[D]')
    y=ref.OPTIMAL_LAG_DAYS.to_numpy(float)
    current=features[columns].reset_index(drop=True).copy()
    hist=np.full((len(req),16),np.nan,dtype='float32');anchor=np.full(len(req),-1,int)
    mapping={k:v.index.to_numpy() for k,v in ref.groupby(['WELL_GROUP_NAME','PROD_INDICATOR'])}
    for key,z in req.groupby(['WELL_GROUP_NAME','PROD_INDICATOR']):
        target=z.index.to_numpy();inds=mapping.get(key)
        if inds is None:continue
        inds=inds[np.argsort(rd[inds])];dd=rd[inds];yy=y[inds]
        last=np.searchsorted(dd,cut[target],side='right')-1
        for j,pos in zip(target,last):
            if pos<0:continue
            at=inds[pos];anchor[j]=at
            prior=yy[:pos+1];age=float((dates[j]-rd[at])/np.timedelta64(1,'D'))
            recent=prior[max(0,pos-9):pos+1]
            h=[yy[pos],age,len(prior),np.mean(prior<=3),np.mean(recent<=3),np.median(recent),
               np.std(recent),np.min(recent),np.max(recent),float((dates[j]-dd[0])/np.timedelta64(1,'D'))]
            h += [float(np.mean(recent==v)) for v in [0,1,2,3]]
            h += [yy[max(0,pos-1)],yy[max(0,pos-4)]]
            hist[j]=h
    for k in range(hist.shape[1]):current[f'history_{k}']=hist[:,k]
    # A recent target is useful only when the underlying input state remains similar.
    numeric=[c for c in columns if c!='indicator']
    av=reference_features[numeric].to_numpy(dtype='float32')
    chosen=av[np.maximum(anchor,0)].copy();chosen[anchor<0]=np.nan
    now=features[numeric].to_numpy(dtype='float32')
    delta=pd.DataFrame(now-chosen,columns=['change_'+c for c in numeric])
    current=pd.concat([current,delta],axis=1)
    current['indicator']=pd.Categorical(req.PROD_INDICATOR,categories=['LIQ_PROD_DAILY','MAX_TUBING_PRES','OIL_PROD_DAILY','WATER_CUT','WH_TEMP'])
    return current

def train_history(requests,features,columns):
    date=pd.to_datetime(requests.PROD_DATE,format='mixed');xs=[];ys=[]
    for horizon in [7,30,90]:
        xx=history_features(requests,features,requests,features,date-pd.Timedelta(days=horizon),columns)
        xs.append(xx);ys.append(requests.OPTIMAL_LAG_DAYS.to_numpy(int))
    x=pd.concat(xs,ignore_index=True);y=np.concatenate(ys)
    clf=LGBMClassifier(n_estimators=500,learning_rate=.035,num_leaves=23,max_depth=6,
                      min_child_samples=120,colsample_bytree=.85,reg_lambda=15.,n_jobs=2,
                      random_state=20260919,verbosity=-1,deterministic=True,force_col_wise=True)
    clf.fit(x,np.minimum(y,4),categorical_feature=['indicator'])
    return dict(clf=clf,columns=columns,short_rate=float(np.mean(y<=3)),decision_weight=9.)
