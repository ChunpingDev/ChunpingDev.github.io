"""Past-only correlation shape, expanding history, and missingness features."""
from pathlib import Path
import numpy as np,pandas as pd
from .features import load_raw
from .correlation import rolling_lag_corr

def covariance_curve(x,y,w):
    x=np.asarray(x,float);y=np.asarray(y,float);n=len(x);lags=np.arange(46);t=np.arange(n)[:,None]
    xx=x[np.maximum(0,t-lags)];xx=np.where(t>=lags,xx,0)
    yy=np.where(t>=lags,np.broadcast_to(y[:,None],xx.shape),0);ct=np.minimum(np.maximum(t-lags+1,0),np.maximum(1,w-lags))
    start=np.maximum(0,t+1-np.maximum(1,w-lags))
    def roll(a):
        cs=np.vstack([np.zeros((1,46)),np.cumsum(a,axis=0)])
        return cs[1:]-cs[start,lags]
    sx=roll(xx);sy=roll(yy);sxy=roll(xx*yy)
    sx0=pd.Series(x);sy0=pd.Series(y)
    mx=sx0.rolling(w,min_periods=1).mean().to_numpy()[:,None]
    my=sy0.rolling(w,min_periods=1).mean().to_numpy()[:,None]
    vx=sx0.rolling(w,min_periods=2).std(ddof=0).fillna(0).to_numpy()[:,None]
    vy=sy0.rolling(w,min_periods=2).std(ddof=0).fillna(0).to_numpy()[:,None]
    den=vx*vy*np.minimum(t+1,w)
    out=np.zeros_like(sxy)
    np.divide(sxy-sx*my-sy*mx+ct*mx*my,den,out=out,where=(den>1e-9)&(ct>=5))
    return np.clip(out,-2,2).astype('float32')

def summarize(curve,prefix,positions,full=False):
    c=curve[positions];out={}
    if full:
        for lag in range(46):out[f'{prefix}_v{lag}']=c[:,lag]
    for absolute in [False,True]:
        v=np.abs(c) if absolute else c
        pre=prefix+('_a' if absolute else '_p')
        order=np.argsort(v,axis=1);out[pre+'_argmax']=v.argmax(axis=1)
        out[pre+'_max']=v.max(axis=1);out[pre+'_min']=v.min(axis=1)
        out[pre+'_short']=v[:,:4].max(axis=1);out[pre+'_long']=v[:,4:].max(axis=1)
        out[pre+'_gap']=out[pre+'_short']-out[pre+'_long']
        out[pre+'_contrast']=v.max(axis=1)-np.median(v,axis=1)
        out[pre+'_top2']=order[:,-2];out[pre+'_top3']=order[:,-3]
        for l in [0,1,2,3,4,6,10,20,30,40,44,45]:out[pre+f'_l{l}']=v[:,l]
    return out

def build_extra(data_dir,requests,verbose=False,raw=None):
    inj,prod=load_raw(data_dir) if raw is None else raw
    req=requests.copy().reset_index(drop=True);req['date']=pd.to_datetime(req.PROD_DATE,format='mixed')
    ai=inj.groupby(['WELL_GROUP_NAME','date']).INJ_VOL_DAILY.mean()
    cols=sorted(req.PROD_INDICATOR.unique());bp=prod.groupby(['WELL_GROUP_NAME','date'])[cols].mean()
    out=[]
    for gi,(g,r) in enumerate(req.groupby('WELL_GROUP_NAME')):
        ix=pd.date_range(min(inj.date.min(),prod.date.min()),r.date.max())
        x=ai.loc[g].reindex(ix) if g in ai.index.get_level_values(0) else pd.Series(np.nan,index=ix)
        ys=bp.loc[g].reindex(ix)
        for c,rr in r.groupby('PROD_INDICATOR'):
            pos=ix.get_indexer(rr.date);y=ys[c];feat={}
            for name,s in [('xi',x),('yp',y)]:
                obs=s.notna();change=s.ffill().diff().abs()>1e-6
                time=np.arange(len(s));last=np.maximum.accumulate(np.where(obs,time,-1))
                lastchange=np.maximum.accumulate(np.where(change,time,-1))
                feat[name+'_days_missing']=(time-last)[pos]
                feat[name+'_days_constant']=(time-lastchange)[pos]
                for w in [14,45,90,180,365]:
                    feat[f'{name}_nchanges{w}']=change.rolling(w,min_periods=1).sum().to_numpy()[pos]
                    feat[f'{name}_coverage{w}']=obs.rolling(w,min_periods=1).mean().to_numpy()[pos]
            for fill in ['zero','ffill']:
                xx=x.fillna(0) if fill=='zero' else x.ffill().fillna(0)
                yy=y.fillna(0) if fill=='zero' else y.ffill().fillna(0)
                for smooth in [1,7,15]:
                    a=xx.rolling(smooth,min_periods=1).mean();b=yy.rolling(smooth,min_periods=1).mean()
                    for w in [45,90,180,10000]:
                        pre=f'nc_{fill}_s{smooth}_w{w}'
                        cv=covariance_curve(a,b,w)
                        feat.update(summarize(cv,pre,pos,full=(w==90)))
                        if w in [90,180] and smooth in [1,7]:
                            reverse=covariance_curve(b,a,w)
                            feat.update(summarize(reverse,pre+'_reverse',pos))
                            for absolute in [False,True]:
                                ca=np.abs(cv[pos]) if absolute else cv[pos]
                                cb=np.abs(reverse[pos]) if absolute else reverse[pos]
                                lagf=ca.argmax(axis=1);lagr=cb.argmax(axis=1)
                                signed=np.where(ca.max(axis=1)>=cb.max(axis=1),lagf,-lagr)
                                suffix='_bothabs' if absolute else '_bothpos'
                                feat[pre+suffix+'_signed']=signed
                                feat[pre+suffix+'_magnitude']=np.abs(signed)
                                feat[pre+suffix+'_gap']=ca.max(axis=1)-cb.max(axis=1)
                        if smooth==1:
                            cc=rolling_lag_corr(a,b,w,True,5)
                            feat.update(summarize(cc,pre+'_pear',pos))
                for diff in [1,7]:
                    a=xx.diff(diff).fillna(0);b=yy.diff(diff).fillna(0)
                    for w in [45,90,180]:
                        cv=covariance_curve(a,b,w)
                        feat.update(summarize(cv,f'nc_{fill}_d{diff}_w{w}',pos))
            out.append(pd.DataFrame(feat,index=rr.index,dtype='float32'))
        if verbose and gi%20==0:print('extra features',gi,flush=True)
    return pd.concat(out).sort_index().replace([np.inf,-np.inf],np.nan)
