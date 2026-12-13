"""Reservoir and operation features derived only from published inputs."""
import re
import numpy as np
import pandas as pd
from .core import load_data

def enrich_refined(data, data_dir):
    wells,op,layers=load_data(data_dir)
    static={}
    for w,g in layers.groupby('WELL_ID',sort=False):
        f={}
        for name,sub in [('s2',g[g.YCZMC.eq('S2')]),('open',g[g.SKQK.eq(1)])]:
            sub=sub.copy()
            h=pd.to_numeric(sub.YXHD,errors='coerce').fillna(0).clip(lower=0)
            f['x_g_'+name+'_h']=h.sum()
            for col in ['STL','KXD','HSBHD','SFSBHD','SYDS']:
                val=pd.to_numeric(sub[col],errors='coerce')
                valid=val.gt(0)&h.gt(0)
                f[f'x_g_{name}_{col}']=np.average(val[valid],weights=h[valid]) if valid.any() else np.nan
            p=pd.to_numeric(sub.STL,errors='coerce').fillna(0).clip(lower=0)
            por=pd.to_numeric(sub.KXD,errors='coerce').fillna(0).clip(0,100)/100
            sw=pd.to_numeric(sub.HSBHD,errors='coerce').fillna(100).clip(0,100)/100
            f['x_g_'+name+'_kh']=(p*h).sum()
            f['x_g_'+name+'_oil_capacity']=(h*por*(1-sw)).sum()
        static[w]=f
    contexts={}
    for (w,o),g in data.groupby(['well','origin'],sort=False):
        d=wells[w][1];o=int(o);r=d.iloc[o];f=dict(static.get(w,{}))
        matches=[]
        for m in re.finditer(r'(\d{1,2})(?:[-－—至~](\d{1,2}))?日([^,，;；]{0,50})',str(r.BZ)):
            if any(term in m[3] for term in ['队','压裂','下泵']):
                start,end=int(m[1]),int(m[2] or m[1])
                if 1<=start<=end<=r.date.days_in_month:matches.append((start,end))
        if matches:
            start=min(a for a,b in matches);end=max(b for a,b in matches)
            days=float(r.SCTS) if pd.notna(r.SCTS) else r.date.days_in_month
            before=min(max(start-1,0),days);after=max(days-before,0)
            f.update(x_note_start=start,x_note_end=end,x_note_after=after,
                     x_note_fraction=after/max(days,.1))
            for c in ['RCYL','RCYL1']:
                cur=float(r[c]) if pd.notna(r[c]) else 0
                pre=float(d[c].iloc[max(o-1,0)]) if pd.notna(d[c].iloc[max(o-1,0)]) else cur
                for shrink in [3,10]:
                    post=(cur*(days+shrink)-pre*before)/(after+shrink)
                    f[f'x_note_{c}_{shrink}']=np.clip(post,.01,max(cur,pre,.1)*8)
        contexts[(w,o)]=f
    more=pd.DataFrame([contexts[(w,int(o))] for w,o in zip(data.well,data.origin)],index=data.index)
    return pd.concat([data,more],axis=1)
