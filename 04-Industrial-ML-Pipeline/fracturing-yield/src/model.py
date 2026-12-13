"""Small-data response models. All fitted quantities belong to a training fold."""
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from sklearn.ensemble import ExtraTreesRegressor
from .physical import design, anchor


def condition(d, kind='late'):
    if kind == 'late':
        return d.after_fraction.lt(.7) & d.frac_day.gt(15)
    if kind == 'early':
        return ~(d.after_fraction.lt(.7) & d.frac_day.gt(15))
    if kind == 'event':
        return d.sample_type.eq('event')
    if kind == 'partial':
        return d.after_fraction.lt(.8)
    return pd.Series(True, index=d.index)


class ResponseModel:
    def __init__(self, config):
        self.config = dict(config)

    def matrix(self, d):
        c = self.config
        x = design(d, c.get('features', 'core'))
        if c.get('drop_calendar'):
            x=x.drop(columns=[k for k in x if k in ['origin_year','origin_month','history_months','target_month','target_sin','target_cos']])
        if c.get('ratios'):
            for prefix in ['RCYL','RCYL1','PL']:
                a=np.maximum(d[prefix+'_lag0'].fillna(0).to_numpy(),0)+.15
                for col in [k for k in d if k.startswith(prefix+'_') and any(t in k for t in ['lag','mean','post'])]:
                    x['ratio_'+col]=np.clip(np.log((np.maximum(d[col].fillna(0).to_numpy(),0)+.15)/a),-5,5)
        if c.get('future_context'):
            # All 12 future operational inputs are published at inference time.
            for col in ['future_PL', 'future_YY', 'future_TY', 'future_SCTS']:
                for stat in ['mean', 'min', 'max', 'std']:
                    x['context_' + col + '_' + stat] = d.groupby('event_id')[col].transform(stat).fillna(-999)
                for h in [1, 2, 3]:
                    first = d.loc[d.h.eq(h)].set_index('event_id')[col]
                    x[f'context_{col}_{h}'] = d.event_id.map(first).fillna(-999)
        return x

    def fit(self, data):
        c = self.config
        d = data.copy()
        if c.get('subset'):
            d = d.loc[d.sample_type.eq('event') & condition(d, c['subset'])]
        elif c.get('augment', True) is False:
            d = d.loc[d.sample_type.eq('event')]
        if c.get('positive_only'):
            d=d.loc[d.y.gt(0)]
        x = self.matrix(d)
        self.columns = x.columns.tolist()
        counts = d.loc[d.sample_type.eq('event')].groupby('well').event_id.nunique()
        weights = np.array([1 / max(counts.get(w, 1), 1) for w in d.well])
        weights *= np.where(d.sample_type.eq('ordinary'), c.get('augment_weight', .08), 1.)
        weights *= np.maximum(.5 ** (d.h.to_numpy() - 1), c.get('h_floor', .03))
        if c.get('origin_floor'):
            weights*=np.where(d.RCYL_lag0.ge(c['origin_floor']),1,.2)
        a = anchor(d, c.get('anchor', 'last'))
        y = d.y.to_numpy(float)
        if c.get('target', 'log') == 'relative':
            y = (y + .15) / a
            weights /= np.maximum(y, .2) ** c.get('relative_weight', 1.)
        else:
            y = np.log(y + .15) - np.log(a)
        if c.get('family') == 'xgb':
            from xgboost import XGBRegressor
            self.model=XGBRegressor(n_estimators=c.get('iterations',450),max_depth=c.get('depth',3),
                learning_rate=.03,min_child_weight=3,reg_lambda=15,subsample=.85,colsample_bytree=.8,
                objective=c.get('objective','reg:squarederror'),tree_method='hist',n_jobs=4,random_state=20260918)
        elif c.get('family') == 'extra':
            self.model = ExtraTreesRegressor(n_estimators=300, min_samples_leaf=c.get('leaf', 8),
                max_features=.8, random_state=c.get('seed', 20260918), n_jobs=4)
        else:
            self.model = CatBoostRegressor(iterations=c.get('iterations', 650), depth=c.get('depth', 4),
                learning_rate=c.get('lr', .035), l2_leaf_reg=c.get('l2', 12),
                loss_function=c.get('loss', 'RMSE'), random_seed=c.get('seed', 20260918),
                thread_count=4, verbose=False, allow_writing_files=False)
        self.model.fit(x, y, sample_weight=weights)
        return self

    def predict(self, d):
        c = self.config
        z = self.model.predict(self.matrix(d).reindex(columns=self.columns))
        a = anchor(d, c.get('anchor', 'last'))
        if c.get('target', 'log') == 'relative':
            p = z * a - .15
        else:
            p = np.exp(np.clip(z, -10, 10)) * a - .15
        return np.maximum(p, 0) * d.future_active.to_numpy(float)


class HorizonModel:
    """Separate early forecast horizons with identical group/sample weighting."""
    def __init__(self,config):self.config=dict(config)
    def fit(self,d):
        self.models=[]
        self.ranges=[(1,1),(2,3),(4,12)]
        for lo,hi in self.ranges:
            self.models.append(ResponseModel(self.config).fit(d[d.h.between(lo,hi)]))
        return self
    def predict(self,d):
        p=np.empty(len(d))
        for (lo,hi),model in zip(self.ranges,self.models):
            mask=d.h.between(lo,hi).to_numpy()
            if mask.any():p[mask]=model.predict(d.loc[mask])
        return p
