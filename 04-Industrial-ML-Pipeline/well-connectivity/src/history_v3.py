"""Causal multi-scale label history and hierarchical lag classification."""
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier
from .history_v2 import history_features

INDICATORS=['LIQ_PROD_DAILY','MAX_TUBING_PRES','OIL_PROD_DAILY','WATER_CUT','WH_TEMP']


def enriched_features(requests,features,reference,reference_features,cutoffs,columns):
    """All target aggregates are restricted to each row's explicit label cutoff."""
    req=requests.reset_index(drop=True);ref=reference.reset_index(drop=True)
    base=history_features(req,features,ref,reference_features,cutoffs,columns)
    dates=pd.to_datetime(req.PROD_DATE,format='mixed').to_numpy('datetime64[D]').astype(int)
    rd=pd.to_datetime(ref.PROD_DATE,format='mixed').to_numpy('datetime64[D]').astype(int)
    cut=np.asarray(cutoffs,dtype='datetime64[D]').astype(int)
    if np.any(cut>=dates):raise ValueError('History cutoff must precede prediction date')
    y=ref.OPTIMAL_LAG_DAYS.to_numpy(float)
    names=[]
    for k in range(1,9):names += [f'lag{k}_label',f'lag{k}_age']
    for days in [14,45,90,180,365]:
        names += [f'past{days}_{s}' for s in ['n','shortmean','longmean','std','change_rate','class0','class1','class2','class3','class4']]
    names += ['run_n','run_age','same_segment_run_n','same_segment_run_age']
    values=np.full((len(req),len(names)),np.nan,dtype='float32')
    mapping={k:z.index.to_numpy() for k,z in ref.groupby(['WELL_GROUP_NAME','PROD_INDICATOR'])}
    # Calculate each anchor once, regardless of the number of forecast horizons.
    banks={}
    for key,idx in mapping.items():
        idx=idx[np.argsort(rd[idx],kind='stable')];dd=rd[idx];yy=y[idx];cl=np.minimum(yy,4).astype(int)
        bank=np.full((len(idx),len(names)),np.nan,dtype='float32')
        for pos in range(len(idx)):
            record=[]
            for k in range(1,9):
                at=pos-k+1
                record += [yy[at],dd[at]] if at>=0 else [np.nan,np.nan]
            for days in [14,45,90,180,365]:
                start=np.searchsorted(dd,dd[pos]-days+1);recent=yy[start:pos+1];classes=cl[start:pos+1]
                short=recent[recent<=3];long=recent[recent>3]
                record += [len(recent),np.mean(short) if len(short) else np.nan,np.mean(long) if len(long) else np.nan,
                           np.std(recent),np.mean(np.diff(classes)!=0) if len(classes)>1 else 0.]
                record += [np.mean(classes==i) for i in range(5)]
            run=pos
            while run>0 and yy[run-1]==yy[pos]:run-=1
            segment=pos
            while segment>0 and (yy[segment-1]<=3)==(yy[pos]<=3):segment-=1
            record += [pos-run+1,dd[run],pos-segment+1,dd[segment]]
            bank[pos]=record
        banks[key]=(dd,yy,bank)
    for key,z in req.groupby(['WELL_GROUP_NAME','PROD_INDICATOR']):
        if key not in banks:continue
        idx=z.index.to_numpy();dd,yy,bank=banks[key]
        at=np.searchsorted(dd,cut[idx],side='right')-1;ok=at>=0
        values[idx[ok]]=bank[at[ok]]
    for j,name in enumerate(names):
        if name.endswith('_age'):values[:,j]=dates-values[:,j]
    extra=pd.DataFrame(values,columns=['v3_'+c for c in names])
    # Other indicators in the same group provide a frozen, shared physical state.
    for indicator in INDICATORS:
        peer=np.full((len(req),4),np.nan,dtype='float32')
        for group,z in req.groupby('WELL_GROUP_NAME'):
            key=(group,indicator)
            if key not in banks:continue
            idx=z.index.to_numpy();dd,yy,bank=banks[key]
            at=np.searchsorted(dd,cut[idx],side='right')-1;ok=at>=0;ix=idx[ok];a=at[ok]
            peer[ix,0]=yy[a];peer[ix,1]=dates[ix]-dd[a]
            peer[ix,2]=1-bank[a,names.index('past90_class4')]
            peer[ix,3]=bank[a,names.index('past90_change_rate')]
        for j,label in enumerate(['label','age','short90','change90']):extra[f'peer_{indicator}_{label}']=peer[:,j]
    return pd.concat([base,extra],axis=1)


def training_matrix(requests,features,columns):
    date=pd.to_datetime(requests.PROD_DATE,format='mixed');xs=[]
    for horizon in [7,30,90]:
        xs.append(enriched_features(requests,features,requests,features,date-pd.Timedelta(days=horizon),columns))
    return pd.concat(xs,ignore_index=True),np.tile(requests.OPTIMAL_LAG_DAYS.to_numpy(int),3)


def fit_model(x,y,kind='multiclass'):
    params=dict(n_estimators=600,learning_rate=.03,num_leaves=23,max_depth=6,min_child_samples=120,
                colsample_bytree=.85,reg_lambda=15.,n_jobs=3,random_state=20260920,
                verbosity=-1,deterministic=True,force_col_wise=True)
    if kind=='multiclass':
        clf=LGBMClassifier(**params).fit(x,np.minimum(y,4),categorical_feature=['indicator'])
        return {'kind':kind,'clf':clf}
    if kind in ['hierarchical','short']:
        segment=LGBMClassifier(**params).fit(x,(y>3).astype(int),categorical_feature=['indicator']) if kind=='hierarchical' else None
        short=y<=3
        clf=LGBMClassifier(**params).fit(x.loc[short],y[short],categorical_feature=['indicator'])
        return {'kind':kind,'segment':segment,'clf':clf}
    raise ValueError(kind)


def probabilities(model,x):
    if model['kind']=='multiclass':return model['clf'].predict_proba(x)
    if model['kind']=='short':return model['clf'].predict_proba(x)
    long=model['segment'].predict_proba(x)[:,1]
    p=np.zeros((len(x),5));p[:,:4]=model['clf'].predict_proba(x)*(1-long[:,None]);p[:,4]=long
    return p
