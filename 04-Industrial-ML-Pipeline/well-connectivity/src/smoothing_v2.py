"""Causal exponential smoothing of input-derived probabilities."""
import numpy as np,pandas as pd

def smooth_probabilities(requests,probabilities,halflife):
    if not halflife:return np.asarray(probabilities).copy()
    r=requests.reset_index(drop=True).copy();r['date']=pd.to_datetime(r.PROD_DATE,format='mixed')
    p=np.asarray(probabilities);out=p.copy()
    for _,z in r.groupby(['WELL_GROUP_NAME','PROD_INDICATOR']):
        inds=z.sort_values('date').index.to_numpy();dates=r.loc[inds,'date']
        out[inds]=pd.DataFrame(p[inds]).ewm(halflife=pd.Timedelta(days=halflife),times=dates,adjust=True).mean().to_numpy()
    return out
