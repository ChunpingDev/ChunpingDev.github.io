"""Entity-aware nonlinear response mapping, without validation-picked entities."""
import numpy as np
from .alignment_v12 import _classifier


def entity_inputs(x,columns):
    z=x[columns].copy()
    z['group']=x.group.astype(str)
    z['entity_pair']=z.group+'|'+z.indicator.astype(str)
    for c in ['indicator','previous_state','group','entity_pair']:z[c]=z[c].astype(str)
    return z


def fit_entity(x,y,columns,seed=20261007):
    xx=entity_inputs(x,columns)
    sizes=x.groupby('group',observed=True).group.transform('size').to_numpy(float)
    w=1/np.sqrt(sizes);w/=w.mean()
    model=_classifier(seed);model.set_params(loss_function='MultiClass')
    model.fit(xx,np.minimum(y,4).astype(int),cat_features=['indicator','previous_state','group','entity_pair'],sample_weight=w)
    return dict(kind='entity_multichannel',model=model,base_columns=columns,columns=list(xx),
                short_rate=float(np.mean(y<=3)),seed=seed)


def probabilities(bundle,x):
    return bundle['model'].predict_proba(entity_inputs(x,bundle['base_columns']))
