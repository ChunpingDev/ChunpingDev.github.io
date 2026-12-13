"""Final inference uses exactly the same input construction as validation."""
import numpy as np
import pandas as pd
from .core import build_dataset,load_data,static_features,event_rows,fracture_ends
from .physical import enrich
from .refined import enrich_refined
from .model import ResponseModel,HorizonModel
from .multi import CurveModel
from .adaptive import enrich_memory,AdaptiveResponse,FoundationResponse
from .event_context import enrich_context,ContextFoundation,ContextTree,ContextTreeBag,StableDense,BalancedDense,CurveTransfer

def dataset(data_dir, mode='standard', training=False):
    d=build_dataset(data_dir,augment=training,include_train=training)
    if training and mode in ['dense','memory','dense_personal','context']:
        existing=set(d.event_id);wells,op,la=load_data(data_dir);extra=[]
        for w,(split,history) in wells.items():
            if split!='train':continue
            geo=static_features(w,op,la)
            for o in range(6,len(history)-12):
                if f'{w}_{o}' in existing:continue
                rows=event_rows(w,history,o,op,geo,'ordinary')
                if np.isfinite([r['y'] for r in rows]).all():extra.extend(rows)
        additional=pd.DataFrame(extra);additional['primary']=False
        d=pd.concat([d,additional],ignore_index=True)
    if training and mode=='dense_personal':
        known=[]
        for w,(split,history) in wells.items():
            if split!='test':continue
            missing=np.flatnonzero(history.RCYL.isna())
            cutoff=int(missing[0])-1
            geo=static_features(w,op,la)
            ends=fracture_ends(history.iloc[:cutoff+1])
            for o in range(6,cutoff):
                rows=event_rows(w,history,o,op,geo,'event' if o in ends else 'ordinary')
                known.extend(r for r in rows if o+r['h']<=cutoff and np.isfinite(r['y']))
        context=pd.DataFrame(known);context['primary']=False
        d=pd.concat([d,context],ignore_index=True)
    if mode in ['physics','refined']:
        d=enrich(d,data_dir)
    if mode=='refined':d=enrich_refined(d,data_dir)
    if mode=='memory':d=enrich_memory(d,data_dir)
    if mode=='context':d=enrich_context(d,data_dir)
    if training:d=d.loc[d.sample_type.ne('test')].copy()
    return d

class V2Ensemble:
    def fit(self,d):
        self.rel=ResponseModel(dict(iterations=850)).fit(d)
        self.absolute=ResponseModel(dict(iterations=850,anchor='absolute')).fit(d)
        return self
    def predict(self,d):
        return 1.05*(.9*self.rel.predict(d)+.1*self.absolute.predict(d))

class CurveEnsemble:
    def fit(self,d):
        self.base=V2Ensemble().fit(d)
        self.curve=CurveModel(dict(features='compact',depth=3)).fit(d)
        return self
    def predict(self,d):
        return np.where(d.h.le(3),self.curve.predict(d),self.base.predict(d))

def new_model(member):
    if member['name'] in ['curve_transfer','curve_robust']:return CurveTransfer(member.get('config',{}))
    if member['name'] in ['balanced_dense','balanced_clean']:return BalancedDense(member.get('config',{}))
    if member['name']=='stable_dense':return StableDense(member.get('config',{}))
    if member['name']=='joint_tree_bag':return ContextTreeBag(member.get('config',{}))
    if member['name'] in ['context_foundation','zone_foundation','joint_foundation','retained_foundation']:return ContextFoundation(member.get('config',{}))
    if member['name']=='joint_tree':return ContextTree(member.get('config',{}))
    if member['name'].startswith('foundation'):return FoundationResponse(member.get('config',{}))
    if member['name'].startswith(('personal','memory','robust_memory','offset_memory')):return AdaptiveResponse(member.get('config',{}))
    if member['name']=='v2':return V2Ensemble()
    if member['name']=='curve_shallow':return CurveEnsemble()
    if member['name'].startswith('horizon'):return HorizonModel(member.get('config',{}))
    return ResponseModel(member.get('config',{}))
