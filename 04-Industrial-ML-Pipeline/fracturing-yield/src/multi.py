"""Forecast the complete response curve jointly using known inputs only."""
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from .physical import design, anchor


class CurveModel:
    def __init__(self, config):
        self.config = dict(config)

    def arrays(self, d):
        order = d.sort_values(['event_id','h'])
        assert order.groupby('event_id').size().eq(12).all()
        first = order.loc[order.h.eq(1)].copy()
        x = design(first, self.config.get('features','compact'))
        for c in ['h', 'h_log', 'target_month','target_sin','target_cos']:
            if c in x:
                x = x.drop(columns=c)
        x.index = first.event_id.to_numpy()
        futurecols = [c for c in order if c.startswith(('future_', 'change_')) or c in ['pl_ratio','x_avg_pl_ratio','x_future_pl_avg']]
        for h in [2,3]:
            more = order.loc[order.h.eq(h), futurecols].copy()
            more.index = x.index
            more.columns = [c+'_h'+str(h) for c in more.columns]
            x = pd.concat([x, more], axis=1)
        return first, order, x.replace([np.inf,-np.inf],np.nan).fillna(-999)

    def fit(self, d):
        cfg = self.config
        first, order, x = self.arrays(d)
        counts = first.loc[first.sample_type.eq('event')].groupby('well').size()
        w = np.array([1/max(counts.get(k,1),1) for k in first.well])
        w *= np.where(first.sample_type.eq('ordinary'),cfg.get('augment_weight',.08),1.)
        self.columns = x.columns.tolist()
        self.scale = np.sqrt(.5**np.arange(3))
        y = np.log(order.y.to_numpy()+.15).reshape(-1,12)
        if cfg.get('smooth'):
            smoothed = (y + np.c_[y[:,1:],y[:,-1]])/2
            y = (1-cfg['smooth'])*y+cfg['smooth']*smoothed
        a = np.log(anchor(order,cfg.get('anchor','last'))).reshape(-1,12)
        y = (y-a)[:,:3]*self.scale
        self.model = CatBoostRegressor(loss_function='MultiRMSE',iterations=cfg.get('iterations',500),
            depth=cfg.get('depth',4),learning_rate=.035,l2_leaf_reg=cfg.get('l2',12),
            random_seed=cfg.get('seed',20260918),thread_count=4,verbose=False,allow_writing_files=False)
        self.model.fit(x,y,sample_weight=w)
        return self

    def predict(self, d):
        first, order, x = self.arrays(d)
        z = self.model.predict(x.reindex(columns=self.columns))/self.scale
        z = z[:,np.minimum(np.arange(12),2)]
        pred = np.maximum(np.exp(np.clip(z.ravel(),-10,10))*anchor(order,self.config.get('anchor','last'))-.15,0)
        pred *= order.future_active.to_numpy()
        return pd.Series(pred,index=order.index).reindex(d.index).to_numpy()
