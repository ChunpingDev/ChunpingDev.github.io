"""Forecast segment transitions relative to the frozen historical segment."""
import numpy as np,pandas as pd
from .alignment_v12 import _classifier


def relative_inputs(x,columns):
    z=x[columns].copy()
    last=x.h_last.to_numpy(float)
    orientation=np.where(last>=4,1.,-1.)
    z['previous_is_long']=(last>=4).astype('float32')
    for c in columns:
        if '_gap' in c and pd.api.types.is_numeric_dtype(z[c]):
            z['oriented_'+c]=(z[c].to_numpy(float)*orientation).astype('float32')
    for c in ['indicator','previous_state']:z[c]=z[c].astype(str)
    return z


def fit_switch(x,y,columns,seed=20261007):
    xx=relative_inputs(x,columns)
    available=x.h_last.notna().to_numpy()
    was_long=x.h_last.to_numpy(float)>=4
    crossed=(np.asarray(y)>=4)!=was_long
    sizes=x.groupby('group',observed=True).group.transform('size').to_numpy(float)
    weights=1/np.sqrt(sizes);weights/=weights.mean()
    model=_classifier(seed);model.set_params(loss_function='Logloss')
    model.fit(xx.loc[available],crossed[available].astype(int),
              cat_features=['indicator','previous_state'],sample_weight=weights[available])
    return dict(kind='segment_switch',model=model,base_columns=columns,columns=list(xx),
                short_rate=float(np.mean(y<=3)),seed=seed)


def probabilities(bundle,x,base_probabilities):
    xx=relative_inputs(x,bundle['base_columns'])
    change=bundle['model'].predict_proba(xx)[:,1]
    was_long=x.h_last.fillna(4).to_numpy(float)>=4
    pl=np.where(was_long,1-change,change)
    conditional=base_probabilities[:,:4]/np.maximum(1e-12,base_probabilities[:,:4].sum(axis=1,keepdims=True))
    empty=conditional.sum(axis=1)<.5
    conditional[empty]=.25
    return np.column_stack([conditional*(1-pl[:,None]),pl])
