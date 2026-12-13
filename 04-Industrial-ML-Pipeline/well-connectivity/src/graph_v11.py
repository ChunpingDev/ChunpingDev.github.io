"""Features from connected wells' frozen training labels only."""
import numpy as np
import pandas as pd


def relations(info):
    info=info.drop_duplicates(['WELL_GROUP_NAME','WELL_NAME','WELL_PURPOSE'])
    sets={}
    for group,z in info.groupby('WELL_GROUP_NAME'):
        sets[group]={'all':set(z.WELL_NAME),
                     'inj':set(z.loc[z.WELL_PURPOSE.eq('注汽井'),'WELL_NAME']),
                     'prod':set(z.loc[z.WELL_PURPOSE.eq('生产井'),'WELL_NAME'])}
    result={}
    for g,a in sets.items():
        result[g]={}
        for kind in ['all','inj','prod']:
            result[g][kind]={h:len(a[kind]&b[kind])/len(a[kind]|b[kind])
                for h,b in sets.items() if h!=g and a[kind]&b[kind]}
    return result


def graph_features(requests,reference,cutoffs,links):
    req=requests.reset_index(drop=True);ref=reference.reset_index(drop=True)
    d=pd.to_datetime(req.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    rd=pd.to_datetime(ref.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    cut=np.broadcast_to(np.asarray(cutoffs,dtype='datetime64[D]'),(len(req),))
    if np.any(cut>=d):raise ValueError('Graph history must precede request')
    target=ref.OPTIMAL_LAG_DAYS.to_numpy(int);mapping={}
    for key,z in ref.groupby(['WELL_GROUP_NAME','PROD_INDICATOR']):
        ix=z.index.to_numpy();ix=ix[np.argsort(rd[ix])];yy=np.minimum(target[ix],4)
        cumulative=np.vstack([np.zeros((1,5)),np.cumsum(yy[:,None]==np.arange(5),axis=0)])
        p=np.arange(len(ix));first=np.maximum(0,p-9)
        recent=(cumulative[p+1]-cumulative[first])/(p+1-first)[:,None]
        mapping[key]=(rd[ix],yy,recent,target[ix])
    names=[]
    for kind in ['all','inj','prod']:
        names += [f'graph_{kind}_{s}' for s in ['neighbors','weight','minage','meanage','last_true']+
                  [f'last_p{k}' for k in range(5)]+[f'recent_p{k}' for k in range(5)]]
    out=np.full((len(req),len(names)),np.nan,dtype='float32')
    for (g,indicator),z in req.groupby(['WELL_GROUP_NAME','PROD_INDICATOR']):
        rows=z.index.to_numpy();n=len(rows)
        for ki,kind in enumerate(['all','inj','prod']):
            weights=[];values=[];ages=[]
            for h,similarity in links.get(g,{}).get(kind,{}).items():
                prior=mapping.get((h,indicator))
                if prior is None:continue
                dates,y,probs,yt=prior
                pos=np.searchsorted(dates,cut[rows],side='right')-1;safe=np.maximum(pos,0)
                age=(d[rows]-dates[safe]).astype(float)
                w=similarity*np.exp(-age/90)*(pos>=0)
                value=np.column_stack([age,yt[safe],y[safe,None]==np.arange(5),probs[safe]])
                weights.append(w);values.append(value);ages.append(np.where(pos>=0,age,np.inf))
            if not weights:
                out[rows,ki*15:ki*15+2]=0
                continue
            w=np.stack(weights,axis=1);v=np.stack(values,axis=1);total=w.sum(axis=1)
            mean=np.sum(w[:,:,None]*v,axis=1)/np.maximum(total[:,None],1e-30)
            arr=np.column_stack([(w>0).sum(axis=1),total,np.min(np.stack(ages,axis=1),axis=1),mean])
            arr[total<=0,2:]=np.nan
            out[rows,ki*15:(ki+1)*15]=arr
    return pd.DataFrame(out,columns=names).replace([np.inf,-np.inf],np.nan)
