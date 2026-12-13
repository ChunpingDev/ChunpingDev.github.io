"""Soft production-balance update of a learned forecast, using observed inputs."""
import numpy as np


def adjust(data, prediction, config):
    pred=np.asarray(prediction,float).copy()
    for _,indexes in data.groupby('event_id',sort=False).indices.items():
        d=data.iloc[indexes]
        order=np.argsort(d.h.to_numpy())
        indexes=np.asarray(indexes)[order];d=data.iloc[indexes]
        active=d.future_active.to_numpy(float)
        original=pred[indexes].copy()
        ratio=d.x_avg_pl_ratio.fillna(1).clip(.2,5).to_numpy(float)**config.get('pump_power',.5)
        # Low-dimensional smooth response after accounting for supplied pump changes.
        curve=config.get('curve_strength',0.)
        if curve and np.count_nonzero(active)>2:
            x=np.log(d.h.to_numpy(float))
            y=np.log((original+.15)/ratio)
            w=np.maximum(.5**(d.h.to_numpy()-1),.03)*active
            xm=np.sum(w*x)/sum(w);ym=np.sum(w*y)/sum(w)
            slope=np.clip(np.sum(w*(x-xm)*(y-ym))/(np.sum(w*(x-xm)**2)+.1),-.35,.1)
            smoothed=np.maximum(np.exp(ym-slope*xm+slope*x)*ratio-.15,0)*active
            pred[indexes]=(1-curve)*original+curve*smoothed
        strength=config.get('balance_strength',0.)
        if strength:
            first=d.iloc[0]
            if not first.future_active:continue
            f=float(first.get('x_note_fraction',np.nan)) if config.get('note_fraction') else np.nan
            if not np.isfinite(f):f=float(first.after_fraction)
            if not np.isfinite(f):continue
            f=np.clip(f,0,1)
            observed=max(float(first.RCYL_lag0),0)
            pre=float(first.x_pre_event_oil)
            if not np.isfinite(pre):pre=observed
            pre=max(pre,0)*config.get('retained',1.)
            prior=pred[indexes[0]]/ratio[0]
            noise=config.get('noise',.3)
            # Minimize (observed - (1-f)*pre - f*post)^2 + noise*(post-prior)^2.
            post=(f*(observed-(1-f)*pre)+noise*prior)/(f*f+noise)
            correction=np.clip((max(post,0)+.15)/(prior+.15),.5,2.)**strength
            pred[indexes]=np.maximum((pred[indexes]+.15)*correction-.15,0)*active
    return pred
