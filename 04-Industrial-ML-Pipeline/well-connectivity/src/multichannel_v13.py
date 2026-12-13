"""Five measurement channels within one well-group/date, never other predictions."""
from pathlib import Path
import numpy as np,pandas as pd
from .alignment_v12 import CURVE_PREFIXES,curve_bank
from .transfer_v7 import INDICATORS

KEYS=['WELL_GROUP_NAME','PROD_DATE','INJ_INDICATOR']


def multichannel_features(requests,features):
    req=requests.reset_index(drop=True)
    ids=req[KEYS].drop_duplicates().reset_index(drop=True)
    index=pd.MultiIndex.from_frame(ids)
    tmp=req[KEYS+['PROD_INDICATOR']].copy();tmp['_row']=np.arange(len(req))
    rows=tmp.pivot(index=KEYS,columns='PROD_INDICATOR',values='_row').reindex(index=index,columns=INDICATORS)
    if rows.isna().any().any():raise ValueError('Measurement views must include all five frozen indicators')
    day=index.get_indexer(pd.MultiIndex.from_frame(req[KEYS]))
    own=np.array([INDICATORS.index(v) for v in req.PROD_INDICATOR],int)
    bank=curve_bank(features).to_numpy().reshape(len(req),len(CURVE_PREFIXES),46)
    curves=bank[rows.to_numpy(int)]
    out={}
    for j,prefix in enumerate(CURVE_PREFIXES):
        raw=np.nan_to_num(curves[:,:,j,:]);v=abs(raw)
        scale=v.std(axis=2)+.02;mean=v.mean(axis=2)
        peak=v.argmax(axis=2);shortpeak=v[:,:,:4].argmax(axis=2)
        gap=(v[:,:,:4].max(axis=2)-v[:,:,4:].max(axis=2))/scale
        stats=dict(peak=peak,short_peak=shortpeak,gap=gap,maximum=v.max(axis=2))
        for k in range(4):stats['relative'+str(k)]=(v[:,:,k]-mean)/scale
        name='cross_'+prefix.removesuffix('_l')
        for channel in range(5):
            for stat,a in stats.items():out[f'{name}_I{channel}_{stat}']=a[day,channel]
        current=v[day,own];centered=current-current.mean(axis=1,keepdims=True)
        for channel in range(5):
            other=v[day,channel];other=other-other.mean(axis=1,keepdims=True)
            den=np.sqrt((centered**2).sum(axis=1)*(other**2).sum(axis=1))+.001
            out[f'{name}_similarity_I{channel}']=(centered*other).sum(axis=1)/den
        out[name+'_short_channel_count']=(peak<=3).sum(axis=1)[day]
        out[name+'_gap_consensus']=gap.mean(axis=1)[day]
        out[name+'_own_gap_minus_consensus']=gap[day,own]-gap.mean(axis=1)[day]
    return pd.DataFrame(out,dtype='float32')


def anchor_columns(context):
    return [c for c in context if '_I' in c and (c.endswith('_gap') or
            (c.endswith('_peak') and not c.endswith('_short_peak')))]


def build_context(data_dir,requests):
    """Synthetic views are raw-measurement feature calculations, not predictions.

    The channel list is fixed from training, so a singleton request obtains the
    same context as a full test template. Placeholder targets are never read.
    """
    from .pipeline_v2 import all_features
    keys=requests[KEYS].drop_duplicates().reset_index(drop=True)
    shadow=pd.concat([keys.assign(PROD_INDICATOR=c,OPTIMAL_LAG_DAYS=np.nan) for c in INDICATORS],ignore_index=True)
    bank=all_features(data_dir,shadow)
    context=multichannel_features(shadow,bank)
    row=pd.MultiIndex.from_frame(shadow.iloc[:,:4]).get_indexer(pd.MultiIndex.from_frame(requests.iloc[:,:4]))
    if np.any(row<0):raise ValueError('Cannot locate requested measurement view')
    return bank.iloc[row].reset_index(drop=True),context.iloc[row].reset_index(drop=True)


def fit_multichannel(x,y,columns,seed=20261007):
    from .alignment_v12 import _classifier
    xx=x[columns].copy()
    for c in ['indicator','previous_state']:xx[c]=xx[c].astype(str)
    sizes=x.groupby('group',observed=True).group.transform('size').to_numpy(float)
    weights=1/np.sqrt(sizes);weights/=weights.mean()
    model=_classifier(seed);model.set_params(loss_function='MultiClass')
    model.fit(xx,np.minimum(y,4).astype(int),cat_features=['indicator','previous_state'],sample_weight=weights)
    return dict(kind='multichannel',model=model,columns=columns,short_rate=float(np.mean(y<=3)),seed=seed)


def probabilities(bundle,x):
    xx=x[bundle['columns']].copy()
    for c in ['indicator','previous_state']:xx[c]=xx[c].astype(str)
    return bundle['model'].predict_proba(xx)
