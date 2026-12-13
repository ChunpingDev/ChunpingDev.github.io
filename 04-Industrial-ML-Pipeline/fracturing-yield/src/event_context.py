"""Published operating context and geology of the actual fractured interval."""
import re
import numpy as np
import pandas as pd
from .core import load_data
from .physical import pump_average,number,anchor
from .adaptive import FoundationResponse,compact_matrix
from .model import ResponseModel
from catboost import CatBoostRegressor


def enrich_context(data,data_dir):
    wells,op,layers=load_data(data_dir)
    row_inputs={}
    for wid,(_,history) in wells.items():
        vals=[]
        for row in history.itertuples():
            note=str(row.BZ)
            changes=re.findall(r'(\d{1,2})日(?:上调|下调|调|核实)冲次\s*(\d+(?:\.\d+)?)\s*[-－—一至~]\s*(\d+(?:\.\d+)?)',note)
            pump=pump_average(row)
            days=row.date.days_in_month
            vals.append(dict(avg_pl=pump,pl_transition=pump/max(number(row.PL,1),1),
                changes=len(changes),change_day=float(changes[-1][0]) if changes else np.nan,
                failure=float(any(t in note for t in ['卡泵','卡死','拔不动','终止','漏失','无液','不出液','供液不足'])),
                waiting=float(any(t in note for t in ['待装机','待连井口','待下泵','待大修','待方案'])),
                intermittent=float('间抽' in note),
                inactive_fraction=max(0,1-number(row.SCTS,days)/days),
                screw=float('螺' in str(row.CYFS)),
                pressure_gap=number(row.TY)-number(row.YY)))
        row_inputs[wid]=vals
    contexts={};geo_cache={}
    for (wid,origin),group in data.groupby(['well','origin'],sort=False):
        origin=int(origin);history=wells[wid][1];hist=history.iloc[:origin+1]
        start=origin
        if '压裂' in str(hist.CSLB.iloc[-1]):
            while start>0 and '压裂' in str(hist.CSLB.iloc[start-1]):start-=1
        else:start=origin+1
        previous=max(start-1,0);pre=history.iloc[previous];last=history.iloc[origin]
        own=row_inputs[wid][origin]
        f={'ctx_event_length':origin-start+1,'ctx_pre_oil':number(pre.RCYL),
           'ctx_pre_liquid':number(pre.RCYL1),'ctx_pre_oil_fraction':number(pre.RCYL)/max(number(pre.RCYL1,1),1),
           'ctx_origin_pump_avg':own['avg_pl'],'ctx_origin_inactive':own['inactive_fraction'],
           'ctx_origin_failure':own['failure'],'ctx_origin_waiting':own['waiting'],
           'ctx_origin_screw':own['screw']}
        for c in ['RCYL','RCYL1']:
            f[f'ctx_event_{c}_gain']=np.log((max(number(last[c],0),0)+.15)/(max(number(pre[c],0),0)+.15))
        g=op[op.WELL_ID.eq(wid)]
        if start<=origin:
            g=g[g.date.dt.to_period('M').between(history.date.iloc[start].to_period('M'),last.date.to_period('M'))]
        else:g=g.iloc[:0]
        cachekey=(wid,str(g.date.min()))
        if cachekey not in geo_cache:
            z={'zone_matched':float(len(g)>0)}
            if len(g):
                u=g.drop_duplicates(['layer','interval'])
                h=pd.to_numeric(u.effective_h,errors='coerce')
                perm=pd.to_numeric(u.perm,errors='coerce');perm=perm.where(perm<=10,perm/1000)
                sand=pd.to_numeric(g.sand_volume,errors='coerce').sum(min_count=1)
                z.update(zone_h=h.sum(min_count=1),zone_kh=(perm*h).sum(min_count=1),zone_stages=len(g),
                    zone_sand_per_h=sand/max(h.sum(),.1),zone_selective=g['mode'].fillna('').str.contains('选').mean(),
                    zone_multi=g['mode'].fillna('').str.contains('多').mean())
                intervals=[]
                for s in u.interval.astype(str):
                    numbers=[float(v) for v in re.findall(r'\d+(?:\.\d+)?',s)]
                    if len(numbers)>=2:intervals.append((min(numbers),max(numbers)))
                layers_w=layers[layers.WELL_ID.eq(wid)].copy();lo=pd.to_numeric(layers_w.SYDS,errors='coerce');hi=pd.to_numeric(layers_w.SYDS1,errors='coerce')
                overlap=np.zeros(len(layers_w))
                for a,b in intervals:overlap=np.maximum(overlap,np.maximum(np.minimum(hi,b)-np.maximum(lo,a),0).fillna(0).to_numpy())
                weight=overlap/np.maximum((hi-lo).fillna(1).to_numpy(),.1)*pd.to_numeric(layers_w.YXHD,errors='coerce').fillna(0).to_numpy()
                z['zone_depth_layers']=int(np.sum(weight>0))
                for col in ['STL','KXD','HSBHD','SFSBHD','CCCD']:
                    v=pd.to_numeric(layers_w[col],errors='coerce').to_numpy(float);good=(weight>0)&np.isfinite(v)&(v>0)
                    z['zone_'+col]=float(np.average(v[good],weights=weight[good])) if good.any() else np.nan
            geo_cache[cachekey]=z
        f.update(geo_cache[cachekey]);contexts[(wid,origin)]=f
    extra=[]
    for row in data.itertuples():
        wid,origin,h=row.well,int(row.origin),int(row.h)
        f=dict(contexts[(wid,origin)]);current=row_inputs[wid][origin];future=row_inputs[wid][origin+h]
        for name in ['pl_transition','changes','change_day','failure','waiting','intermittent','inactive_fraction','screw','pressure_gap']:
            f['ctx_future_'+name]=future[name]
        f['ctx_future_pump_avg']=future['avg_pl']
        f['ctx_pump_ratio']=np.clip(future['avg_pl']/max(current['avg_pl'],1),.1,10)
        f['ctx_pump_transition_change']=future['pl_transition']-current['pl_transition']
        f['ctx_pressure_gap_change']=future['pressure_gap']-current['pressure_gap']
        extra.append(f)
    return pd.concat([data,pd.DataFrame(extra,index=data.index)],axis=1)


CONTEXT=['ctx_event_length','ctx_pre_oil','ctx_pre_liquid','ctx_pre_oil_fraction',
    'ctx_event_RCYL_gain','ctx_origin_pump_avg','ctx_future_pump_avg','ctx_pump_ratio',
    'ctx_future_pl_transition','ctx_future_changes','ctx_future_failure','ctx_future_waiting',
    'ctx_future_intermittent','ctx_future_inactive_fraction','ctx_pressure_gap_change',
    'ctx_origin_failure','ctx_origin_waiting','ctx_origin_inactive']
GEO=['zone_matched','zone_h','zone_kh','zone_sand_per_h','zone_selective','zone_multi',
    'zone_STL','zone_KXD','zone_HSBHD','zone_SFSBHD','zone_CCCD']


class ContextFoundation(FoundationResponse):
    def matrix(self,d):
        if self.config.get('retain_v6'):
            x=compact_matrix(d,memory=False,geology=True)
            add=['ctx_event_length','ctx_pre_oil','ctx_pre_liquid','ctx_event_RCYL_gain',
                 'ctx_origin_pump_avg','ctx_future_pump_avg','ctx_pump_ratio',
                 'ctx_origin_waiting','ctx_future_failure','ctx_future_waiting','ctx_future_intermittent',
                 'zone_STL','zone_KXD','zone_HSBHD','zone_sand_per_h']
            return pd.concat([x,d.reindex(columns=add)],axis=1).replace([np.inf,-np.inf],np.nan)
        # Drop duplicated seasonal/mean variables to keep a compact context.
        x=compact_matrix(d,memory=False,geology=False)
        drop=['origin_month','RCYL_mean12','RCYL1_mean12','HS_mean12','PL_mean12',
            'BX_mean12','YY_mean12','TY_mean12','CMD_mean12','norm_RCYL_mean12',
            'norm_RCYL1_mean12','norm_PL_mean12','future_workover','future_frac']
        x=x.drop(columns=drop)
        cols=[]
        if self.config.get('context'):cols+=CONTEXT
        if self.config.get('geology'):cols+=GEO
        return pd.concat([x,d.reindex(columns=cols)],axis=1).replace([np.inf,-np.inf],np.nan)

    def fit(self,d):
        ev=d.sample_type.eq('event')&d.h.isin([1,2,3,6,12])
        ordinary=d.sample_type.eq('ordinary')&d.origin.mod(6).eq(0)&d.h.isin([1,3])
        d=d[ev|ordinary]
        self.training_x=self.matrix(d);self.columns=self.training_x.columns.tolist()
        self.training_y=np.log(d.y.to_numpy()+.15)-np.log(d.RCYL_lag0.fillna(d.last_positive).clip(lower=0).to_numpy()+.15)
        self.training_rows=len(d);self._restore();return self

    def predict(self,d):
        if self.model is None:self._restore()
        q=self.model.predict(self.matrix(d).reindex(columns=self.columns),output_type='quantiles',alphas=np.linspace(.025,.975,39).tolist())
        a=d.RCYL_lag0.fillna(d.last_positive).clip(lower=0).to_numpy()+.15
        samples=np.maximum(np.exp(np.clip(q,-10,10))*a[:,None]-.15,0)
        loss=np.mean(abs(samples[:,:,None]-samples[:,None,:])/(samples[:,:,None]+samples[:,None,:]+1e-6),axis=2)
        return samples[np.arange(len(d)),loss.argmin(axis=1)]*d.future_active.to_numpy()


class ContextTree(ResponseModel):
    def matrix(self,d):
        x=super().matrix(d)
        return pd.concat([x,d.reindex(columns=CONTEXT+GEO)],axis=1).fillna(-999)


class ContextTreeBag:
    def __init__(self,config):self.config=dict(config)
    def fit(self,d):
        self.models=[]
        for seed in self.config.get('seeds',[20260918,20260923]):
            config={**self.config,'seed':seed}
            self.models.append(ContextTree(config).fit(d))
        return self
    def predict(self,d):return np.mean([m.predict(d) for m in self.models],axis=0)


class StableDense:
    """Average independent seed fits of the established dense-window learner."""
    def __init__(self,config):self.config=dict(config)
    def fit(self,d):
        self.models=[]
        for seed in [20260923,20261007,20261101]:
            self.models.append(ResponseModel({**self.config,'family':'cat','seed':seed}).fit(d))
        return self
    def predict(self,d):return np.mean([m.predict(d) for m in self.models],axis=0)


class BalancedDense(ResponseModel):
    """Equal well contributions for both event and ordinary training windows."""
    def fit(self,data):
        c=self.config;d=data.copy()
        if c.get('censor_crossing'):
            ordered=d.sort_values(['event_id','h'])
            crossed=ordered.groupby('event_id').future_frac.cumsum().reindex(d.index).gt(0)
            d=d[~(d.sample_type.eq('ordinary')&crossed)].copy()
        x=self.matrix(d);self.columns=x.columns.tolist()
        count=d[d.sample_type.eq('event')].groupby('well').event_id.nunique()
        hweight=np.maximum(.5**(d.h.to_numpy()-1),.03)
        ordinary=d.sample_type.eq('ordinary').to_numpy()
        original=hweight*np.array([1/max(count.get(w,1),1) for w in d.well])*np.where(ordinary,.08,1.)
        # Preserve the original total event/ordinary mass, while sharing each equally across wells.
        weights=original.copy()
        for mask in [ordinary,~ordinary]:
            g=pd.DataFrame({'well':d.well.to_numpy()[mask],'hweight':hweight[mask]})
            totals=g.groupby('well').hweight.sum()
            average_mass=original[mask].sum()/len(totals)
            weights[mask]=hweight[mask]/g.well.map(totals).to_numpy()*average_mass
        a=anchor(d,c.get('anchor','last'))
        y=np.log(d.y.to_numpy()+.15)-np.log(a)
        self.model=CatBoostRegressor(iterations=650,depth=4,learning_rate=.035,l2_leaf_reg=12,
            loss_function='RMSE',random_seed=20260918,thread_count=4,verbose=False,allow_writing_files=False)
        self.model.fit(x,y,sample_weight=weights)
        self.training_rows=len(d)
        return self


class CurveTransfer:
    """Learn later-month ratios to month one; the first-month forecast stays fixed."""
    def __init__(self,config):self.config=dict(config)
    def matrix(self,d):
        x=compact_matrix(d,memory=False,geology=True)
        for c in ['future_PL','future_SCTS','future_YY','future_TY']:
            first=d[d.h.eq(1)].set_index('event_id')[c]
            initial=d.event_id.map(first)
            x['first_'+c]=initial.to_numpy()
            x['relative_first_'+c]=(d[c]-initial).to_numpy()
        for c in ['ctx_future_pump_avg','ctx_pump_ratio','ctx_future_failure','ctx_future_waiting']:
            x[c]=d[c]
        return x.replace([np.inf,-np.inf],np.nan).fillna(-999)
    def fit(self,d):
        x=self.matrix(d);self.columns=x.columns.tolist()
        first=d[d.h.eq(1)].set_index('event_id').y
        target_anchor=d.event_id.map(first).to_numpy()
        valid=(target_anchor>.15)&d.h.ge(2).to_numpy()
        counts=d[d.sample_type.eq('event')].groupby('well').event_id.nunique()
        w=np.array([1/max(counts.get(w,1),1) for w in d.well])
        w*=np.where(d.sample_type.eq('ordinary'),.08,1.)
        w*=np.maximum(.5**(d.h.to_numpy()-2),.03)
        y=np.log((d.y.to_numpy()+.15)/(target_anchor+.15))
        self.model=CatBoostRegressor(iterations=650,depth=4,learning_rate=.035,l2_leaf_reg=12,
            loss_function=self.config.get('loss','RMSE'),random_seed=20260918,thread_count=4,verbose=False,allow_writing_files=False)
        self.model.fit(x[valid],y[valid],sample_weight=w[valid]);return self
    def predict(self,d):
        z=self.model.predict(self.matrix(d).reindex(columns=self.columns))
        original=d['_v6_prediction'].to_numpy()
        first=d[d.h.eq(1)].set_index('event_id')['_v6_prediction']
        a=d.event_id.map(first).to_numpy()
        p=np.maximum(np.exp(np.clip(z,-3,3))*(a+.15)-.15,0)*d.future_active.to_numpy()
        return np.where(d.h.eq(1).to_numpy()|(a<=.15),original,p)
