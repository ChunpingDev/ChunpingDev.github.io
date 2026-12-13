"""Offline context limited to each supplied batch's observation end."""
import numpy as np,pandas as pd
from .features import load_raw
from .features_v2 import covariance_curve,summarize

def build_context(data_dir,requests,observation_end,verbose=False):
    inj,prod=load_raw(data_dir);end=pd.Timestamp(observation_end)
    # Enforce the batch boundary before any imputation or aggregation.
    inj=inj[inj.date<=end];prod=prod[prod.date<=end]
    req=requests.reset_index(drop=True).copy();req['date']=pd.to_datetime(req.PROD_DATE,format='mixed')
    if (req.date>end).any():raise ValueError('Request beyond available observations')
    ai=inj.groupby(['WELL_GROUP_NAME','date']).INJ_VOL_DAILY.mean()
    bi=prod.groupby(['WELL_GROUP_NAME','date'])[sorted(req.PROD_INDICATOR.unique())].mean()
    out=[]
    for gi,(g,z) in enumerate(req.groupby('WELL_GROUP_NAME')):
        ix=pd.date_range(min(inj.date.min(),prod.date.min()),end)
        x=ai.loc[g].reindex(ix) if g in ai.index.get_level_values(0) else pd.Series(np.nan,index=ix)
        y=bi.loc[g].reindex(ix)
        for c,r in z.groupby('PROD_INDICATOR'):
            pos=ix.get_indexer(r.date);f={}
            for fill in ['zero','linear']:
                a=x.fillna(0) if fill=='zero' else x.interpolate().ffill().fillna(0)
                b=y[c].fillna(0) if fill=='zero' else y[c].interpolate().ffill().fillna(0)
                for smooth in [1,7]:
                    aa=a.rolling(smooth,min_periods=1).mean();bb=b.rolling(smooth,min_periods=1).mean()
                    for w in [60,90,180]:
                        curve=covariance_curve(aa,bb,w)
                        for shift in [0,30,60]:
                            pp=np.minimum(pos+shift,len(ix)-1)
                            pre=f'ctx_{fill}_s{smooth}_w{w}_f{shift}'
                            summary=summarize(curve,pre,pp)
                            # Relative peaks retain scale while limiting redundant columns.
                            f.update({k:v for k,v in summary.items() if any(k.endswith(s) for s in ['_argmax','_gap','_contrast','_short','_long'])})
            f['ctx_available_future_days']=np.minimum(60,len(ix)-1-pos)
            f['indicator']=r.PROD_INDICATOR.to_numpy()
            out.append(pd.DataFrame(f,index=r.index))
        if verbose and gi%30==0:print('context',gi,flush=True)
    result=pd.concat(out).sort_index()
    for c in result:
        if c!='indicator':result[c]=result[c].astype('float32')
    return result
