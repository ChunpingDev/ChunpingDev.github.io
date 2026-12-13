import numpy as np


def rolling_lag_corr(x,y,window,truncated=False,min_periods=10):
    """Calendar-day Pearson curves for past injection against current production."""
    x=np.asarray(x,dtype=float);y=np.asarray(y,dtype=float)
    n=len(x);lags=np.arange(46);times=np.arange(n)[:,None]
    xx=x[np.maximum(0,times-lags)]
    xx=np.where(times>=lags,xx,np.nan)
    yy=np.broadcast_to(y[:,None],xx.shape)
    valid=np.isfinite(xx)&np.isfinite(yy)
    xx=np.where(valid,xx,0.);yy=np.where(valid,yy,0.)
    windows=np.maximum(1,window-lags) if truncated else np.full(46,window)
    starts=np.maximum(0,times+1-windows)
    def roll(a):
        cs=np.concatenate([np.zeros((1,46)),np.cumsum(a,axis=0)],axis=0)
        return cs[1:]-cs[starts,lags]
    count=roll(valid.astype(float));sx=roll(xx);sy=roll(yy)
    sx2=roll(xx*xx);sy2=roll(yy*yy);sxy=roll(xx*yy)
    vx=np.maximum(0,count*sx2-sx*sx);vy=np.maximum(0,count*sy2-sy*sy)
    den=np.sqrt(vx*vy)
    usable=(count>=min_periods)&(vx>1e-10*np.maximum(1,count*sx2))&(vy>1e-10*np.maximum(1,count*sy2))
    out=np.zeros_like(den)
    np.divide(count*sxy-sx*sy,den,out=out,where=usable)
    return np.clip(out,-1,1).astype('float32')
