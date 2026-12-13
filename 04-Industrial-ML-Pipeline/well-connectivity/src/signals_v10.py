"""Observed-data response evidence with explicit missingness and time cadence."""
from pathlib import Path
import numpy as np
import pandas as pd
from .features import load_raw
from .correlation import rolling_lag_corr


def summarize(curve, positions, prefix):
    c=curve[positions];out={}
    for absolute in [False,True]:
        v=abs(c) if absolute else c
        name=prefix+('_abs' if absolute else '_pos')
        out[name+'_lag']=v.argmax(axis=1)
        out[name+'_gap']=v[:,:4].max(axis=1)-v[:,4:].max(axis=1)
        out[name+'_max']=v.max(axis=1)
        scale=np.std(v,axis=1)+.01
        out[name+'_relative_gap']=out[name+'_gap']/scale
        for j in [0,1,2,3,4,6]:
            out[name+f'_v{j}']=v[:,j]
            if j:out[name+f'_contrast{j}']=(v[:,j]-v[:,0])/scale
    return out


def build_signals(data_dir,requests,verbose=False):
    req=requests.reset_index(drop=True).copy()
    req['date']=pd.to_datetime(req.PROD_DATE,format='mixed')
    inj,prod=load_raw(data_dir)
    info=pd.read_csv(Path(data_dir)/'train/well_group_info.csv')
    roles=info[['WELL_GROUP_NAME','WELL_NAME','WELL_PURPOSE']].drop_duplicates()
    inj=inj.merge(roles,on=['WELL_GROUP_NAME','WELL_NAME'],how='left')
    prod=prod.merge(roles,on=['WELL_GROUP_NAME','WELL_NAME'],how='left')
    start=min(inj.date.min(),prod.date.min());parts=[]
    for gi,(group,z) in enumerate(req.groupby('WELL_GROUP_NAME')):
        ix=pd.date_range(start,z.date.max())
        aa=inj[inj.WELL_GROUP_NAME.eq(group)]
        bb=prod[prod.WELL_GROUP_NAME.eq(group)]
        for indicator,rr in z.groupby('PROD_INDICATOR'):
            positions=ix.get_indexer(rr.date);out={}
            for mode in ['all','roles']:
                a=aa if mode=='all' else aa[aa.WELL_PURPOSE.eq('注汽井')|aa.WELL_PURPOSE.isna()]
                b=bb if mode=='all' else bb[bb.WELL_PURPOSE.eq('生产井')|bb.WELL_PURPOSE.isna()]
                x=a.groupby('date').INJ_VOL_DAILY.mean().reindex(ix)
                y=b.groupby('date')[indicator].mean().reindex(ix)
                valid=x.notna()&y.notna()
                for window in [30,60,90,180]:
                    prefix=f'obs_{mode}_w{window}'
                    for name,mask in [('x',x.notna()),('y',y.notna()),('pair',valid)]:
                        out[prefix+'_'+name+'_coverage']=mask.rolling(window,min_periods=1).mean().to_numpy()[positions]
                    # Calendar-day lags, with missing pairs excluded rather than filled.
                    curve=rolling_lag_corr(x,y,window,True,5)
                    out.update(summarize(curve,positions,prefix))
                # An observation-index curve is a separate sampling hypothesis;
                # retain its day-span so the learner can judge sparse sampling.
                common=np.flatnonzero(valid.to_numpy())
                at=np.searchsorted(common,positions,side='right')-1
                usable=at>=0
                for window in [30,60]:
                    prefix=f'event_{mode}_w{window}'
                    if len(common):
                        curve=rolling_lag_corr(x.to_numpy()[common],y.to_numpy()[common],window,False,5)
                        values=summarize(curve,np.maximum(at,0),prefix)
                        for key,value in values.items():
                            value=np.asarray(value,dtype='float32');value[~usable]=np.nan;out[key]=value
                        first=common[np.maximum(at-window+1,0)]
                        last=common[np.maximum(at,0)]
                        span=(last-first).astype(float);span[~usable]=np.nan
                        age=(positions-last).astype(float);age[~usable]=np.nan
                        out[prefix+'_span']=span;out[prefix+'_age']=age
                    else:
                        for key in summarize(np.zeros((1,46)),np.zeros(len(rr),int),prefix):out[key]=np.full(len(rr),np.nan)
                        out[prefix+'_span']=np.full(len(rr),np.nan);out[prefix+'_age']=np.full(len(rr),np.nan)
            parts.append(pd.DataFrame(out,index=rr.index,dtype='float32'))
        if verbose and gi%20==0:print('observed signals',gi,flush=True)
    return pd.concat(parts).sort_index()
