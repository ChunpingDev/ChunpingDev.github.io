"""A full 4..45 conditional distribution, not a replacement long point estimate."""
import numpy as np
from .alignment_v12 import _classifier


def fit_long(x, y, columns, seed=20261007):
    xx=x[columns].copy()
    for c in ['indicator','previous_state']:xx[c]=xx[c].astype(str)
    sizes=x.groupby('group',observed=True).group.transform('size').to_numpy(float)
    weights=1/np.sqrt(sizes);weights/=weights.mean()
    long=np.asarray(y)>=4
    model=_classifier(seed)
    model.set_params(loss_function='MultiClass')
    model.fit(xx.loc[long],np.asarray(y)[long].astype(int),
              cat_features=['indicator','previous_state'],sample_weight=weights[long])
    return dict(kind='long_distribution',model=model,columns=columns,seed=seed,
                short_rate=float(np.mean(np.asarray(y)<=3)))


def conditional_probabilities(bundle,x):
    xx=x[bundle['columns']].copy()
    for c in ['indicator','previous_state']:xx[c]=xx[c].astype(str)
    p=np.zeros((len(xx),46))
    classes=bundle['model'].classes_.astype(int)
    if np.any((classes<4)|(classes>45)):raise ValueError('Unexpected long labels')
    p[:,classes]=bundle['model'].predict_proba(xx)
    return p


def full_probabilities(bundle,x,base_probabilities):
    p=conditional_probabilities(bundle,x)*base_probabilities[:,4,None]
    p[:,:4]=base_probabilities[:,:4]
    if not np.isfinite(p).all() or not np.allclose(p.sum(axis=1),1.,atol=1e-7):
        raise ValueError('Invalid full lag distribution')
    return p
