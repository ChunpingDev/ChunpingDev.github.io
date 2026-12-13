"""Train on actual frozen monthly forecast origins rather than row-relative gaps."""
import numpy as np,pandas as pd
from .transfer_v7 import history_matrix
from .wellpair_v4 import history_pair_features
from .alignment_v12 import alignment_features,_classifier,probabilities


def build_blocks(reference,inputs,signals,curves,columns):
    ref=reference.reset_index(drop=True)
    dates=pd.to_datetime(ref.PROD_DATE,format='mixed')
    values=ref.OPTIMAL_LAG_DAYS.to_numpy(int)
    first=dates.min().to_period('M');last=dates.max().to_period('M')
    origins=pd.period_range(first,last,freq='M').to_timestamp(how='end').normalize()
    basecols=[c for c in columns if not c.startswith('align_') and c!='previous_state']
    parts=[];targets=[];identifiers=[];records=[]
    for origin in origins:
        ix=np.flatnonzero(((dates>origin)&(dates<=origin+pd.Timedelta(days=92))).to_numpy())
        if not len(ix):continue
        req=ref.iloc[ix].reset_index(drop=True)
        cut=np.full(len(req),np.datetime64(origin.date()))
        hx=history_matrix(req,inputs.iloc[ix].reset_index(drop=True),ref,inputs,cut)
        sx=history_pair_features(req,signals.iloc[ix].reset_index(drop=True),ref,signals,cut)
        ax=alignment_features(req,curves.iloc[ix].reset_index(drop=True),ref,curves,cut)
        xx=pd.concat([pd.concat([hx,sx],axis=1)[basecols+['group']],ax],axis=1)
        available=hx.h_last.notna().to_numpy()
        parts.append(xx.loc[available].reset_index(drop=True))
        targets.append(values[ix][available]);identifiers.append(ix[available])
        records.append(dict(origin=str(origin.date()),future_rows=len(ix),known_history_rows=int(available.sum()),
                            no_history_rows=int((~available).sum()),max_horizon=int(hx.horizon.max())))
    if not parts:raise ValueError('No forecast training tasks')
    tx=pd.concat(parts,ignore_index=True);y=np.concatenate(targets);ids=np.concatenate(identifiers)
    counts=np.bincount(ids,minlength=len(ref))
    tx['_target_row']=ids;tx['_forecast_views']=counts[ids]
    return tx,y,records


def fit_blocks(x,y,columns,source_short_rate,seed=20261007):
    xx=x[columns].copy()
    for c in ['indicator','previous_state']:xx[c]=xx[c].astype(str)
    unique=x[['group','_target_row']].drop_duplicates().groupby('group',observed=True).size()
    size=x.group.map(unique).to_numpy(float)
    w=1/np.sqrt(size)/x['_forecast_views'].to_numpy(float);w/=w.mean()
    target=np.minimum(y,4).astype(int);last=x.h_last.to_numpy(float)
    available=np.isfinite(last);same=target==last
    stay=_classifier(seed);stay.set_params(loss_function='Logloss')
    stay.fit(xx.loc[available],same[available].astype(int),cat_features=['indicator','previous_state'],sample_weight=w[available])
    switch=_classifier(seed+1);switch.set_params(loss_function='MultiClass')
    change=available&~same
    switch.fit(xx.loc[change],target[change],cat_features=['indicator','previous_state'],sample_weight=w[change])
    return dict(kind='forecast_blocks',models=[stay,switch],columns=columns,
                seed=seed,short_rate=float(source_short_rate),forecast_days=92,
                training_origin_cadence='all observed month ends',inverse_target_view_weight=True)
