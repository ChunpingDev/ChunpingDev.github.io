"""Input-only lag evidence before aggregation across individual well pairs."""
import numpy as np
import pandas as pd
from .features import load_raw,INDICATORS
from .correlation import rolling_lag_corr


def build_pair_features(data_dir,requests,verbose=False):
    inj,prod=load_raw(data_dir);req=requests.reset_index(drop=True).copy()
    req['date']=pd.to_datetime(req.PROD_DATE,format='mixed');parts=[]
    for gi,(group,z) in enumerate(req.groupby('WELL_GROUP_NAME')):
        aa=inj[inj.WELL_GROUP_NAME==group];bb=prod[prod.WELL_GROUP_NAME==group]
        ix=pd.date_range(min(inj.date.min(),prod.date.min()),z.date.max())
        a=aa.pivot(index='date',columns='WELL_NAME',values='INJ_VOL_DAILY').reindex(ix).ffill().fillna(0)
        for indicator,zz in z.groupby('PROD_INDICATOR'):
            b=bb.pivot(index='date',columns='WELL_NAME',values=indicator).reindex(ix).ffill().fillna(0)
            pos=ix.get_indexer(zz.date);out={}
            out['pair_n_inj']=np.full(len(zz),a.shape[1]);out['pair_n_prod']=np.full(len(zz),b.shape[1])
            for window in [60,90,180]:
                curves=[]
                for ac in a:
                    for bc in b:
                        curves.append(rolling_lag_corr(a[ac],b[bc],window,True,10)[pos])
                curves=np.asarray(curves) if curves else np.zeros((1,len(zz),46),dtype='float32')
                for stat,c in [('mean',np.mean(curves,axis=0)),('absmean',np.mean(abs(curves),axis=0)),('absmax',np.max(abs(curves),axis=0))]:
                    pre=f'pair_w{window}_{stat}_'
                    for lag in range(46):out[pre+f'l{lag}']=c[:,lag]
                    out[pre+'short']=c[:,:4].max(axis=1);out[pre+'long']=c[:,4:].max(axis=1)
                    out[pre+'gap']=out[pre+'short']-out[pre+'long'];out[pre+'best']=c.argmax(axis=1)
                # Fraction of well pairs whose strongest response is in 0..3 days.
                out[f'pair_w{window}_short_votes']=np.mean(abs(curves).argmax(axis=2)<=3,axis=0)
            parts.append(pd.DataFrame(out,index=zz.index,dtype='float32'))
        if verbose and gi%20==0:print('well pairs',gi,flush=True)
    return pd.concat(parts).sort_index()


def history_pair_features(requests,current,reference,reference_features,cutoffs):
    req=requests.reset_index(drop=True);ref=reference.reset_index(drop=True)
    rd=pd.to_datetime(ref.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    cut=np.asarray(cutoffs,dtype='datetime64[D]');anchor=np.full(len(req),-1,int)
    dates=pd.to_datetime(req.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    if (cut>=dates).any():raise ValueError('Label cutoff must precede request date')
    if list(current)!=list(reference_features):raise ValueError('Pair feature column mismatch')
    mapping={k:z.index.to_numpy() for k,z in ref.groupby(['WELL_GROUP_NAME','PROD_INDICATOR'])}
    for key,z in req.groupby(['WELL_GROUP_NAME','PROD_INDICATOR']):
        if key not in mapping:continue
        idx=mapping[key];idx=idx[np.argsort(rd[idx])];pos=np.searchsorted(rd[idx],cut[z.index],side='right')-1
        valid=pos>=0;anchor[z.index[valid]]=idx[pos[valid]]
    now=current.reset_index(drop=True)
    old=reference_features.to_numpy()[np.maximum(0,anchor)].copy();old[anchor<0]=np.nan
    changes=pd.DataFrame(now.to_numpy()-old,columns=['anchor_delta_'+c for c in now])
    return pd.concat([now,changes],axis=1)
