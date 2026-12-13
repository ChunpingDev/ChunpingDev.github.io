"""Causal forcing, production-state and event-response features.

Every normalization is confined to this group's measurements at/before the
request date. Injection pressure and temperature supplement sparse volume.
"""
from pathlib import Path
import numpy as np
import pandas as pd
from .features import load_raw, INDICATORS
from .correlation import rolling_lag_corr


def _state(s, prefix):
    s = s.astype(float)
    f = s.ffill()
    t = np.arange(len(s))
    seen = s.notna().to_numpy()
    change = f.diff()
    scale = f.rolling(90, min_periods=5).std(ddof=0) + 1e-3
    level = f.rolling(90, min_periods=5).mean()
    z = (f-level)/scale
    out = {prefix+'_current_z': z, prefix+'_scale': scale,
           prefix+'_last': f, prefix+'_age': t-np.maximum.accumulate(np.where(seen,t,-1))}
    for w in [3, 7, 15, 30, 60, 90, 180]:
        roll = s.rolling(w,min_periods=1)
        mean = roll.mean()
        out[prefix+f'_w{w}_coverage'] = roll.count()/w
        out[prefix+f'_w{w}_level_z'] = (mean-level)/scale
        out[prefix+f'_w{w}_scale_ratio'] = roll.std(ddof=0)/scale
        out[prefix+f'_w{w}_change'] = (f-f.shift(w))/scale
        out[prefix+f'_w{w}_activity'] = (s.abs()>1e-8).rolling(w,min_periods=1).mean()
        out[prefix+f'_w{w}_up'] = (change/scale>.25).rolling(w,min_periods=1).mean()
        out[prefix+f'_w{w}_down'] = (change/scale<-.25).rolling(w,min_periods=1).mean()
    for k in [0,1,2,3,4,6,8,12,18]:
        segment = f.shift(k*7).rolling(7,min_periods=1).mean()
        out[prefix+f'_bin{k}'] = (segment-level)/scale
    for sign, mask in [('up',change/scale>.5),('down',change/scale<-.5),
                       ('start',(f>0)&(f.shift(1)<=0)),('stop',(f<=0)&(f.shift(1)>0))]:
        last = np.maximum.accumulate(np.where(mask,t,-1))
        out[prefix+'_event_age_'+sign] = np.where(last>=0,t-last,np.nan)
        anchor = f.to_numpy()[np.maximum(last,0)]
        out[prefix+'_since_'+sign] = (f.to_numpy()-anchor)/scale.to_numpy()
    return pd.DataFrame(out,index=s.index)


def _curve(x, y, prefix):
    out = {}
    for w in [45,90,180]:
        for mode in ['level','change']:
            xx=x.ffill().fillna(0); yy=y.ffill().fillna(0)
            if mode=='change':
                xx=xx.diff().fillna(0); yy=yy.diff().fillna(0)
            c=rolling_lag_corr(xx,yy,w,True,5)
            pre=prefix+f'_{mode}_w{w}'
            for absolute in [False,True]:
                v=abs(c) if absolute else c
                p=pre+('_abs' if absolute else '_pos')
                out[p+'_lag']=v.argmax(axis=1)
                out[p+'_gap']=v[:,:4].max(axis=1)-v[:,4:].max(axis=1)
                out[p+'_strength']=v.max(axis=1)
                for lo,hi in [(0,4),(4,10),(10,20),(20,30),(30,46)]:
                    out[p+f'_mean{lo}']=v[:,lo:hi].mean(axis=1)
    return pd.DataFrame(out,index=x.index)


def build_events(data_dir, requests, verbose=False):
    req=requests.reset_index(drop=True).copy()
    req['date']=pd.to_datetime(req.PROD_DATE,format='mixed')
    inj,prod=load_raw(data_dir)
    info=pd.read_csv(Path(data_dir)/'train/well_group_info.csv')
    roles=info[['WELL_GROUP_NAME','WELL_NAME','WELL_PURPOSE']].drop_duplicates()
    inj=inj.merge(roles,on=['WELL_GROUP_NAME','WELL_NAME'],how='left')
    prod=prod.merge(roles,on=['WELL_GROUP_NAME','WELL_NAME'],how='left')
    inj=inj[inj.WELL_PURPOSE.eq('注汽井')|inj.WELL_PURPOSE.isna()]
    prod=prod[prod.WELL_PURPOSE.eq('生产井')|prod.WELL_PURPOSE.isna()]
    start=min(inj.date.min(),prod.date.min()); parts=[]
    for gi,(group,z) in enumerate(req.groupby('WELL_GROUP_NAME')):
        ix=pd.date_range(start,z.date.max())
        aa=inj[inj.WELL_GROUP_NAME.eq(group)]
        bb=prod[prod.WELL_GROUP_NAME.eq(group)]
        a=aa.groupby('date')[['INJ_VOL_DAILY','STEAM_INJ_PRES','WH_TEMP']].mean().reindex(ix)
        b=bb.groupby('date')[INDICATORS].mean().reindex(ix)
        shared=[]
        for name,col in [('volume','INJ_VOL_DAILY'),('pressure','STEAM_INJ_PRES'),('steamtemp','WH_TEMP')]:
            shared.append(_state(a[col],'ev_'+name))
        for j,col in enumerate(INDICATORS):
            state=_state(b[col],f'ev_prod{j}')
            shared.append(state[[c for c in state if any(k in c for k in
                ['current_z','scale_ratio','coverage','event_age','_change','_last'])]])
        shared=pd.concat(shared,axis=1)
        for indicator,rows in z.groupby('PROD_INDICATOR'):
            pos=ix.get_indexer(rows.date)
            extra=[shared,_state(b[indicator],'ev_target')]
            for name,col in [('pressure','STEAM_INJ_PRES'),('steamtemp','WH_TEMP')]:
                extra.append(_curve(a[col],b[indicator],'ev_response_'+name))
            frame=pd.concat(extra,axis=1).iloc[pos].copy()
            frame.index=rows.index
            parts.append(frame.astype('float32'))
        if verbose and gi%15==0:print('events',gi+1,flush=True)
    return pd.concat(parts).sort_index().replace([np.inf,-np.inf],np.nan)


def anchor_columns(events):
    return [c for c in events if any(k in c for k in ['current_z','_w30_change','_w90_change','_event_age','_gap'])]
