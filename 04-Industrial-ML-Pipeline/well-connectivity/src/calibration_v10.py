"""Low-capacity probability calibration fitted to past forecast errors only."""
import numpy as np
from scipy.special import softmax
from sklearn.linear_model import Ridge

INDICATORS=['LIQ_PROD_DAILY','MAX_TUBING_PRES','OIL_PROD_DAILY','WATER_CUT','WH_TEMP']


def features(requests,p,horizon):
    logp=np.log(np.clip(p,1e-5,1))
    logp-=logp.mean(axis=1,keepdims=True)
    indicators=(requests.PROD_INDICATOR.to_numpy()[:,None]==np.array(INDICATORS)[None,:]).astype(float)
    # Sharing the identity map prevents an unconstrained second classifier.
    duration=np.clip(np.asarray(horizon,float)/90,0,2)[:,None]
    return np.column_stack([np.ones(len(p)),logp,indicators,
        (logp[:,:,None]*indicators[:,None,:]).reshape(len(p),-1),duration,logp*duration])


def fit(requests,p,y,horizon,alpha=100):
    x=features(requests,p,horizon)
    target=np.eye(5)[np.minimum(np.asarray(y,int),4)]-p
    model=Ridge(alpha=alpha,fit_intercept=False)
    model.fit(x,target)
    return dict(model=model,alpha=alpha)


def probabilities(bundle,requests,p,horizon):
    adjusted=np.maximum(1e-5,p+bundle['model'].predict(features(requests,p,horizon)))
    return adjusted/adjusted.sum(axis=1,keepdims=True)
