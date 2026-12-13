"""Causal daily group features. No target values and no future measurements."""
from pathlib import Path
import warnings
import numpy as np
import pandas as pd
from .correlation import rolling_lag_corr

INDICATORS=['LIQ_PROD_DAILY','MAX_TUBING_PRES','OIL_PROD_DAILY','WATER_CUT','WH_TEMP']
KEYS=['WELL_GROUP_NAME','PROD_DATE','INJ_INDICATOR','PROD_INDICATOR']

def load_raw(data_dir):
    root=Path(data_dir)
    if not (root/'train').is_dir() or not (root/'test').is_dir():
        raise ValueError('--data_dir must contain the original train/ and test/ directories')
    raw=[]
    for filename in ['well_inj_data.csv','well_prod_data.csv']:
        frame=pd.concat([pd.read_csv(root/s/filename) for s in ['train','test']],ignore_index=True)
        frame['date']=pd.to_datetime(frame.PROD_DATE)
        if frame.duplicated(['WELL_GROUP_NAME','WELL_NAME','date']).any():
            raise ValueError('Duplicate raw well/group/date keys')
        raw.append(frame)
    return raw

def _corr_features(x,y,positions):
    out={}
    for smooth in [1,7]:
        xs=x.rolling(smooth,min_periods=1).mean()
        yy=y.rolling(smooth,min_periods=1).mean()
        for win in [30,60,90,180]:
            cor=rolling_lag_corr(xs,yy,win)[positions]
            pre=f'cc_s{smooth}_w{win}'
            # Preserve the entire curve: short/long competition is not just argmax.
            if smooth==1:
                for lag in range(46):out[f'{pre}_l{lag}']=cor[:,lag]
            for absolute in [False,True]:
                v=np.abs(cor) if absolute else cor
                p=pre+('_abs' if absolute else '_pos')
                out[p+'_lag']=v.argmax(axis=1)
                out[p+'_max']=v.max(axis=1)
                out[p+'_short']=v[:,:4].max(axis=1)
                out[p+'_long']=v[:,4:].max(axis=1)
                out[p+'_gap']=out[p+'_short']-out[p+'_long']
                out[p+'_mean']=v.mean(axis=1)
    return out

def _truncated_features(x,y,positions):
    out={}
    for w in [60,90,120]:
        curve=rolling_lag_corr(x.ffill().fillna(0),y.ffill().fillna(0),w,True,10)[positions]
        pre=f'cc_fftr_w{w}'
        for lag in range(46):out[f'{pre}_l{lag}']=curve[:,lag]
        for absolute in [False,True]:
            v=np.abs(curve) if absolute else curve
            p=pre+('_abs' if absolute else '_pos')
            out[p+'_lag']=v.argmax(axis=1)
            out[p+'_max']=v.max(axis=1)
            out[p+'_short']=v[:,:4].max(axis=1)
            out[p+'_long']=v[:,4:].max(axis=1)
            out[p+'_gap']=out[p+'_short']-out[p+'_long']
    return out

def build_features(data_dir,requests,verbose=False,raw=None):
    inj,prod=load_raw(data_dir) if raw is None else raw
    req=requests.copy().reset_index(drop=True);req['date']=pd.to_datetime(req.PROD_DATE,format='mixed')
    daily={}
    for tag,raw,cols in [('inj',inj,['INJ_VOL_DAILY','WH_TEMP','STEAM_INJ_PRES']),('prod',prod,INDICATORS)]:
        group=raw.groupby(['WELL_GROUP_NAME','date'])[cols]
        parts=[]
        for agg in ['mean','sum','count','std']:
            d=group.sum(min_count=1) if agg=='sum' else group.agg(agg)
            d.columns=[f'{tag}_{c}_{agg}' for c in cols]
            parts.append(d)
        daily[tag]=pd.concat(parts,axis=1)
    info=pd.read_csv(Path(data_dir)/'train/well_group_info.csv')
    info['convert']=pd.to_datetime(info.CONVERT_DATE)
    tables=[]
    for gi,(g,r) in enumerate(req.groupby('WELL_GROUP_NAME',sort=True)):
        ix=pd.date_range(min(inj.date.min(),prod.date.min()),r.date.max())
        base=pd.concat([daily[t].loc[g].reindex(ix) if g in daily[t].index.get_level_values(0)
                        else pd.DataFrame(index=ix,columns=daily[t].columns) for t in ['inj','prod']],axis=1)
        base=base.astype(float)
        shared={}
        # Calendar covariates represent season; no arbitrary numeric group ordinal.
        shared['month_sin']=np.sin(2*np.pi*ix.dayofyear.to_numpy()/365.25)
        shared['month_cos']=np.cos(2*np.pi*ix.dayofyear.to_numpy()/365.25)
        shared['elapsed']=(ix-ix[0]).days.to_numpy()
        inf=info[info.WELL_GROUP_NAME==g]
        shared['n_wells']=np.full(len(ix),inf.WELL_NAME.nunique())
        shared['convert_age']=(ix-inf['convert'].min()).days.to_numpy() if len(inf) else np.zeros(len(ix))
        # Rolling statistics retain missingness separately from observed physical zero.
        for c in base:
            s=base[c]
            shared[c]=s.to_numpy()
            if c.endswith('_count') or c.endswith('_std'):continue
            sf=s.ffill()
            shared[c+'_ffill']=sf.to_numpy()
            for w in [7,30,60,90]:
                roll=s.rolling(w,min_periods=1)
                for stat in ['mean','std','min','max']:
                    shared[f'{c}_w{w}_{stat}']=getattr(roll,stat)().to_numpy()
                shared[f'{c}_w{w}_coverage']=roll.count().to_numpy()/w
                shared[f'{c}_d{w}']=(sf-sf.shift(w)).to_numpy()
        pos=ix.get_indexer(r.date)
        sub=pd.DataFrame({k:v[pos] for k,v in shared.items()},index=r.index)
        sub['group']=g
        sub['indicator']=r.PROD_INDICATOR.values
        # Indicator-specific views let all five outputs share statistical strength.
        extra=[]
        for indicator,rr in r.groupby('PROD_INDICATOR'):
            pp=ix.get_indexer(rr.date)
            xy={}
            for source,prefix in [('inj_INJ_VOL_DAILY','x'),('prod_'+indicator,'y')]:
                for agg in ['mean','sum']:
                    s=base[source+'_'+agg]
                    xy[prefix+'_'+agg]=s
                    for key,values in shared.items():
                        if key.startswith(source+'_'+agg):
                            xykey=prefix+key[len(source):]
                            xy[xykey]=values
            feat={k:v.to_numpy()[pp] if isinstance(v,pd.Series) else v[pp] for k,v in xy.items()}
            # Zero is used only in this explicitly named correlation channel.
            feat.update(_corr_features(base['inj_INJ_VOL_DAILY_sum'].fillna(0),
                                       base['prod_'+indicator+'_mean'].fillna(0),pp))
            feat.update(_truncated_features(base['inj_INJ_VOL_DAILY_mean'],base['prod_'+indicator+'_mean'],pp))
            ex=pd.DataFrame(feat,index=rr.index)
            extra.append(ex)
        sub=pd.concat([sub,pd.concat(extra).sort_index()],axis=1)
        tables.append(sub)
        if verbose and (gi%15==0):print(f'features {gi+1} groups',flush=True)
    result=pd.concat(tables).sort_index()
    # All-NA injection-liquid column was intentionally omitted.
    result=result.replace([np.inf,-np.inf],np.nan)
    for c in result.columns:
        if c not in ['group','indicator']:result[c]=result[c].astype('float32')
    return result
