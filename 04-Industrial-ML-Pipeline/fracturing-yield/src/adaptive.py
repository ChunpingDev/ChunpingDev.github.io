"""Causal well memory, robust relative learning, and foundation-model adapters."""
from pathlib import Path
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from .core import load_data, fracture_ends, features
from .model import ResponseModel


def enrich_memory(data, data_dir=None, wells=None):
    if wells is None:
        wells, _, _ = load_data(data_dir)
    extra = pd.DataFrame(index=data.index)
    blocks = []
    for (wid, origin), group in data.groupby(['well', 'origin'], sort=False):
        origin = int(origin)
        raw = wells[wid][1]
        hist = raw.iloc[:origin + 1]
        f = {}
        for col in ['RCYL', 'RCYL1', 'PL', 'HS']:
            val = pd.to_numeric(hist[col], errors='coerce').to_numpy(float)
            if col == 'HS':
                val = np.maximum(100-val, 0)
            log = np.log(np.maximum(val, 0) + (.15 if col == 'RCYL' else 1.))
            for n in [6, 18]:
                z = log[-n:]
                finite = np.isfinite(z)
                dif = np.diff(z)
                good = dif[np.isfinite(dif)]
                f[f'own_{col}_trend{n}'] = np.median(good) if len(good) else 0.
                f[f'own_{col}_mad{n}'] = np.median(np.abs(good-np.median(good))) if len(good) else 0.
                f[f'own_{col}_level{n}'] = log[-1]-np.median(z[finite]) if finite.any() else np.nan
        oil = hist.RCYL.to_numpy(float)
        pump = hist.PL.to_numpy(float)
        f['own_zero_fraction'] = np.mean(oil[-12:] == 0)
        f['own_active_fraction'] = np.mean(hist.SCTS.to_numpy(float)[-12:] > 0)
        f['own_cyfs_screw'] = float('螺' in str(hist.CYFS.iloc[-1]))
        f['own_positive_months'] = np.sum(oil > 0)
        ends = [e for e in fracture_ends(hist) if 3 <= e < origin]
        f['own_prior_events'] = len(ends)
        for idx, row in group.iterrows():
            h = int(row.h)
            x = dict(f)
            past = [e for e in ends if e+h <= origin]
            gains, liquid_gains = [], []
            for e in past:
                if np.isfinite(oil[e]) and np.isfinite(oil[e+h]):
                    gains.append(np.log((oil[e+h]+.15)/(oil[e]+.15)))
                liq = hist.RCYL1.to_numpy(float)
                if np.isfinite(liq[e]) and np.isfinite(liq[e+h]):
                    liquid_gains.append(np.log((liq[e+h]+1)/(liq[e]+1)))
            x['own_event_gain'] = np.median(gains) if gains else np.nan
            x['own_event_liquid_gain'] = np.median(liquid_gains) if liquid_gains else np.nan
            x['own_event_support'] = len(gains)
            x['own_event_age'] = origin-past[-1] if past else np.nan
            # Historical same-horizon transitions, all labels known by origin.
            starts = np.arange(max(0, origin-30), max(origin-h+1, 0))
            valid = starts[np.isfinite(oil[starts]) & np.isfinite(oil[starts+h])]
            if len(valid):
                gain = np.log((oil[valid+h]+.15)/(oil[valid]+.15))
                plgain = np.log((pump[valid+h]+1)/(pump[valid]+1))
                q = np.log((oil[valid]+.15)/(oil[-1]+.15))
                target_pl = np.log((float(row.future_PL)+1)/(pump[-1]+1))
                dist = np.abs(q) + 1.5*np.abs(plgain-target_pl)
                chosen = np.argsort(dist)[:min(5,len(valid))]
                x['own_analogue_gain'] = np.median(gain[chosen])
                x['own_analogue_distance'] = np.median(dist[chosen])
            else:
                x['own_analogue_gain'] = np.nan
                x['own_analogue_distance'] = np.nan
            future = raw.iloc[origin+h]
            x['own_future_cyfs_screw'] = float('螺' in str(future.CYFS))
            x['own_cyfs_changed'] = float(str(future.CYFS) != str(hist.CYFS.iloc[-1]))
            x['own_event_memory_prediction'] = (oil[-1]+.15)*np.exp(np.clip(x['own_event_gain'], -2, 2))-.15
            x['_idx'] = idx
            blocks.append(x)
    if blocks:
        extra = pd.DataFrame(blocks).set_index('_idx').reindex(data.index)
    return pd.concat([data, extra], axis=1)


def compact_matrix(d, memory=True, geology=False):
    keep = ['h','origin_month','event_now','event_count','months_since_event',
            'frac_day','after_fraction','after_days','frac_multi','pl_ratio',
            'future_SCTS','future_PL','future_BJ','future_CC','future_CC1',
            'future_YY','future_TY','change_PL','change_YY','change_TY',
            'future_active','future_workover','future_frac']
    for col in ['RCYL','RCYL1','HS','PL','BX','YY','TY','CMD']:
        keep += [col+'_lag0',col+'_lag1',col+'_mean3',col+'_mean12']
    keep += ['RCYL_std6','RCYL_premean3','RCYL_post5','RCYL_post15']
    if memory:
        keep += ['own_event_gain','own_event_liquid_gain','own_event_support',
                 'own_analogue_gain','own_analogue_distance','own_zero_fraction',
                 'own_cyfs_screw','own_cyfs_changed','own_RCYL_trend6',
                 'own_RCYL_mad6','own_HS_trend6','own_RCYL_level18']
    if geology:
        keep += ['geo_open_YXHD_sum','geo_open_STL_mean','geo_open_KXD_mean',
                 'geo_open_HSBHD_mean','geo_s2_YXHD_sum','geo_s2_STL_mean',
                 'op_sand_volume_sum','op_perm_mean','op_effective_h_sum']
    x = d[keep].copy()
    for col in ['RCYL','RCYL1','PL']:
        for lag in ['lag1','mean3','mean12']:
            x[f'norm_{col}_{lag}'] = np.log((d[f'{col}_{lag}'].clip(lower=0)+.15)/(d[f'{col}_lag0'].clip(lower=0)+.15))
    return x.replace([np.inf, -np.inf], np.nan).astype(float)


class AdaptiveResponse(ResponseModel):
    def matrix(self, d):
        x = super().matrix(d)
        if self.config.get('memory', True):
            own = d[[c for c in d if c.startswith('own_') and c != 'own_event_memory_prediction']]
            x = pd.concat([x, own], axis=1).fillna(-999)
        if self.config.get('identity'):
            x['well_identity']=d.well.astype(str).to_numpy()
        return x

    def fit(self, data):
        c = self.config
        d = data.copy()
        x = self.matrix(d)
        self.columns = x.columns.tolist()
        counts = d[d.sample_type.eq('event')].groupby('well').event_id.nunique()
        w = np.array([1/max(counts.get(v,1),1) for v in d.well])
        w *= np.where(d.sample_type.eq('ordinary'), c.get('augment_weight',.08), 1.)
        w *= np.maximum(.5**(d.h.to_numpy()-1),.03)
        a = d.RCYL_lag0.fillna(d.last_positive).clip(lower=0).to_numpy()+c.get('offset',.15)
        if c.get('absolute'):
            a=np.ones(len(d))
        y = np.log(d.y.to_numpy()+c.get('offset',.15))-np.log(a)
        if c.get('clip_target'):
            y = np.clip(y,-c['clip_target'],c['clip_target'])
        self.model = CatBoostRegressor(iterations=c.get('iterations',650),depth=c.get('depth',4),
            learning_rate=.035,l2_leaf_reg=12,loss_function=c.get('loss','RMSE'),
            random_seed=20260918,thread_count=4,verbose=False,allow_writing_files=False)
        self.model.fit(x,y,sample_weight=w,cat_features=['well_identity'] if c.get('identity') else None)
        return self

    def predict(self, d):
        c = self.config
        z = self.model.predict(self.matrix(d).reindex(columns=self.columns))
        a = d.RCYL_lag0.fillna(d.last_positive).clip(lower=0).to_numpy()+c.get('offset',.15)
        if c.get('absolute'):
            a=np.ones(len(d))
        return np.maximum(np.exp(np.clip(z,-10,10))*a-c.get('offset',.15),0)*d.future_active.to_numpy()


class FoundationResponse:
    def __init__(self, config):
        self.config = dict(config)

    def fit(self, d):
        c = self.config
        # Keep short horizons dominant, and a small deterministic ordinary context.
        event = d.sample_type.eq('event') & d.h.isin([1,2,3,6,12])
        ordinary = d.sample_type.eq('ordinary') & d.origin.mod(6).eq(0) & d.h.isin([1,3])
        if c.get('events_only'):ordinary &= False
        d = d.loc[event | ordinary].copy()
        x = compact_matrix(d, c.get('memory', True),c.get('geology',False))
        self.columns = x.columns.tolist()
        a = d.RCYL_lag0.fillna(d.last_positive).clip(lower=0).to_numpy()+.15
        y = np.log(d.y.to_numpy()+.15)
        if c.get('relative', True):
            y -= np.log(a)
        self.training_x=x
        self.training_y=y
        self.training_rows=len(d)
        self._restore()
        return self

    def _restore(self):
        from tabicl import TabICLRegressor
        c=self.config
        self.model = TabICLRegressor(n_estimators=c.get('estimators',4),batch_size=1,
            device='cpu',n_jobs=4,use_amp=False,random_state=20260918,
            model_path=str(Path(__file__).resolve().parents[1]/'models'/'tabicl-regressor-v2-20260212.ckpt'),
            allow_auto_download=False,checkpoint_version='tabicl-regressor-v2-20260212.ckpt')
        self.model.fit(self.training_x,self.training_y)

    def __getstate__(self):
        state=self.__dict__.copy()
        state.pop('model',None)
        return state

    def __setstate__(self,state):
        self.__dict__.update(state)
        self.model=None

    def predict(self, d):
        if self.model is None:self._restore()
        c = self.config
        x = compact_matrix(d,c.get('memory',True),c.get('geology',False)).reindex(columns=self.columns)
        if c.get('output')=='smape':
            return self.predict_variants(d)['smape']
        z = self.model.predict(x,output_type=c.get('output','median'))
        if c.get('relative',True):
            a = d.RCYL_lag0.fillna(d.last_positive).clip(lower=0).to_numpy()+.15
        else:
            a = np.ones(len(d))
        return np.maximum(np.exp(np.clip(z,-10,10))*a-.15,0)*d.future_active.to_numpy()

    def predict_variants(self, d):
        if self.model is None:self._restore()
        x=compact_matrix(d,self.config.get('memory',True),self.config.get('geology',False)).reindex(columns=self.columns)
        dist=self.model.predict(x,output_type=['median','quantiles'],alphas=np.linspace(.025,.975,39).tolist())
        a=d.RCYL_lag0.fillna(d.last_positive).clip(lower=0).to_numpy()+.15 if self.config.get('relative',True) else np.ones(len(d))
        samples=np.maximum(np.exp(np.clip(dist['quantiles'],-10,10))*a[:,None]-.15,0)
        loss=np.mean(np.abs(samples[:,:,None]-samples[:,None,:])/(samples[:,:,None]+samples[:,None,:]+1e-6),axis=2)
        best=samples[np.arange(len(d)),np.argmin(loss,axis=1)]
        median=np.maximum(np.exp(np.clip(dist['median'],-10,10))*a-.15,0)
        return {'median':median*d.future_active.to_numpy(),'smape':best*d.future_active.to_numpy()}


def historical_correction(events, history, historical_predictions, mode='recent'):
    """Estimate residual bias from outcomes observable at each forecast origin."""
    past = history[['well','origin','h','y','sample_type','future_active']].copy()
    past['log_error'] = np.clip(np.log((past.y.to_numpy()+.15)/(historical_predictions+.15)), -.8, .8)
    past['observed_month'] = past.origin+past.h
    output = np.zeros(len(events))
    for (_, _), indexes in events.groupby(['well','origin'],sort=False).indices.items():
        event=events.iloc[indexes[0]]
        available=past[past.well.eq(event.well)&past.observed_month.le(event.origin)&past.origin.lt(event.origin)&past.future_active.eq(1)&past.y.notna()]
        if mode=='event':
            available=available[available.sample_type.eq('event')]
            prior=2.
        else:
            available=available[available.origin.ge(event.origin-18)]
            prior=12.
        if len(available):
            # Aggregate overlapping horizons at origin before shrinkage.
            errors=available.groupby('origin').log_error.median()
            bias=float(errors.median())*len(errors)/(len(errors)+prior)
            output[indexes]=bias
    return output
