"""Response curves after selecting injection and production wells by metadata."""
from pathlib import Path
import numpy as np
import pandas as pd
from .features import load_raw
from .features_v2 import covariance_curve
from .correlation import rolling_lag_corr


def build_signals(data_dir, requests, verbose=False):
    req=requests.reset_index(drop=True).copy()
    req['date']=pd.to_datetime(req.PROD_DATE,format='mixed')
    inj,prod=load_raw(data_dir)
    info=pd.read_csv(Path(data_dir)/'train/well_group_info.csv')
    roles=info[['WELL_GROUP_NAME','WELL_NAME','WELL_PURPOSE']].drop_duplicates()
    inj=inj.merge(roles,on=['WELL_GROUP_NAME','WELL_NAME'],how='left')
    prod=prod.merge(roles,on=['WELL_GROUP_NAME','WELL_NAME'],how='left')
    inj=inj[inj.WELL_PURPOSE.eq('\u6ce8\u6c7d\u4e95')|inj.WELL_PURPOSE.isna()]
    prod=prod[prod.WELL_PURPOSE.eq('\u751f\u4ea7\u4e95')|prod.WELL_PURPOSE.isna()]
    start=min(inj.date.min(),prod.date.min())
    parts=[]
    for gi,(g,z) in enumerate(req.groupby('WELL_GROUP_NAME')):
        ix=pd.date_range(start,z.date.max())
        a=inj[inj.WELL_GROUP_NAME.eq(g)].pivot(index='date',columns='WELL_NAME',values='INJ_VOL_DAILY').reindex(ix)
        if not len(a.columns):a=pd.DataFrame(np.nan,index=ix,columns=['unknown'])
        raw=prod[prod.WELL_GROUP_NAME.eq(g)]
        for c,rr in z.groupby('PROD_INDICATOR'):
            b=raw.pivot(index='date',columns='WELL_NAME',values=c).reindex(ix)
            if not len(b.columns):b=pd.DataFrame(np.nan,index=ix,columns=['unknown'])
            x=a.mean(axis=1);y=b.mean(axis=1);pos=ix.get_indexer(rr.date)
            recipes={
              'mixed_zf':(x.fillna(0),y.ffill().fillna(0)),
              'mixed_fz':(x.ffill().fillna(0),y.fillna(0)),
              'wellff':(a.ffill().fillna(0).sum(axis=1),b.ffill().fillna(0).sum(axis=1)),
              'wellzero':(a.fillna(0).sum(axis=1),b.fillna(0).sum(axis=1)),
            }
            out={}
            for name,(xs,ys) in recipes.items():
                for smoothing in [1,7]:
                    xx=xs.rolling(smoothing,min_periods=1).mean()
                    yy=ys.rolling(smoothing,min_periods=1).mean()
                    for window in [60,90,120]:
                        for method in ['cov','pear']:
                            curve=covariance_curve(xx,yy,window) if method=='cov' else rolling_lag_corr(xx,yy,window,True,5)
                            v=abs(curve[pos]);prefix=f'{name}_s{smoothing}_w{window}_{method}'
                            out[prefix+'_lag']=v.argmax(axis=1)
                            out[prefix+'_gap']=v[:,:4].max(axis=1)-v[:,4:].max(axis=1)
                            out[prefix+'_max']=v.max(axis=1)
                            scale=np.std(v,axis=1)+.01
                            out[prefix+'_relative_gap']=out[prefix+'_gap']/scale
                            for lag in [0,1,2,3,6]:out[prefix+f'_short{lag}']=(v[:,lag]-v[:,0])/scale
            parts.append(pd.DataFrame(out,index=rr.index,dtype='float32'))
        if verbose and gi%20==0:print('role signals',gi,flush=True)
    return pd.concat(parts).sort_index()
