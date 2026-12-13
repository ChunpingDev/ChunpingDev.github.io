"""Causal, label-position-aligned response evidence and transition factorization."""
import numpy as np
import pandas as pd

CURVE_PREFIXES = [
    'cc_fftr_w60_l', 'cc_fftr_w90_l', 'cc_fftr_w120_l',
    'cc_s1_w30_l', 'cc_s1_w90_l', 'cc_s1_w180_l',
]


def curve_bank(features):
    columns = [p + str(k) for p in CURVE_PREFIXES for k in range(46)]
    return features[columns].reset_index(drop=True).astype('float32')


def alignment_features(requests, current, reference, reference_curves, cutoffs):
    """All target-conditioned positions/histograms come from labels <= cutoff."""
    req = requests.reset_index(drop=True)
    ref = reference.reset_index(drop=True)
    dates = pd.to_datetime(req.PROD_DATE, format='mixed').to_numpy('datetime64[D]')
    rd = pd.to_datetime(ref.PROD_DATE, format='mixed').to_numpy('datetime64[D]')
    cut = np.broadcast_to(np.asarray(cutoffs, dtype='datetime64[D]'), (len(req),))
    if np.any(cut >= dates):
        raise ValueError('Alignment history must precede the prediction date')
    labels = ref.OPTIMAL_LAG_DAYS.to_numpy(float)
    if not np.isfinite(labels).all():
        raise ValueError('Alignment reference requires observed training labels')
    labels = labels.astype(int)
    anchor = np.full(len(req), -1, dtype=int)
    lag = np.zeros(len(req), dtype=int)
    histogram = np.zeros((len(req), 46), dtype='float32')
    mapping = {k: z.index.to_numpy() for k, z in ref.groupby(['WELL_GROUP_NAME', 'PROD_INDICATOR'])}
    for key, z in req.groupby(['WELL_GROUP_NAME', 'PROD_INDICATOR']):
        target = z.index.to_numpy()
        ii = mapping.get(key, np.array([], dtype=int))
        ii = ii[np.argsort(rd[ii], kind='stable')]
        pos = np.searchsorted(rd[ii], cut[target], side='right') - 1
        ok = pos >= 0
        rows, pp = target[ok], pos[ok]
        if not len(pp):
            continue
        anchor[rows] = ii[pp]
        lag[rows] = labels[ii[pp]]
        counts = np.vstack([np.zeros((1, 46)), np.cumsum(np.eye(46)[labels[ii]], axis=0)])
        h = counts[pp + 1] - counts[np.maximum(0, pp + 1 - 30)]
        histogram[rows] = h / np.maximum(1, h.sum(axis=1, keepdims=True))
    rows = np.arange(len(req))
    old = reference_curves.to_numpy('float32')[np.maximum(anchor, 0)]
    now = current.to_numpy('float32')
    if now.shape[1] != 46 * len(CURVE_PREFIXES) or old.shape != now.shape:
        raise ValueError('Unexpected alignment curve bank')
    out = {}
    for j, prefix in enumerate(CURVE_PREFIXES):
        c = np.nan_to_num(now[:, j*46:(j+1)*46], nan=0.)
        a = np.nan_to_num(old[:, j*46:(j+1)*46], nan=0.)
        v, av = abs(c), abs(a)
        scale = v.std(axis=1) + .02
        ascale = av.std(axis=1) + .02
        chosen, achosen = v[rows, lag], av[rows, lag]
        name = 'align_' + prefix.removesuffix('_l') + '_'
        out[name+'last_raw'] = c[rows, lag]
        out[name+'last_relative'] = (chosen-v.mean(axis=1))/scale
        out[name+'last_short_margin'] = (chosen-v[:, :4].max(axis=1))/scale
        out[name+'last_long_margin'] = (chosen-v[:, 4:].max(axis=1))/scale
        out[name+'last_rank'] = (v <= chosen[:, None]).mean(axis=1)
        out[name+'signed_retention'] = c[rows, lag]*np.sign(a[rows, lag])
        out[name+'strength_change'] = (chosen-v.mean(axis=1))/scale-(achosen-av.mean(axis=1))/ascale
        out[name+'peak_distance'] = abs(v.argmax(axis=1)-lag)
        for radius in [1, 3]:
            picks = np.clip(lag[:, None]+np.arange(-radius, radius+1), 0, 45)
            near = v[rows[:, None], picks].mean(axis=1)
            out[name+f'near{radius}_relative'] = (near-v.mean(axis=1))/scale
        for tag, nc, ac in [('signed', c, a), ('absolute', v, av)]:
            nc = nc-nc.mean(axis=1, keepdims=True)
            ac = ac-ac.mean(axis=1, keepdims=True)
            denom = np.sqrt((nc*nc).sum(axis=1)*(ac*ac).sum(axis=1))+.001
            out[name+tag+'_shape_retention'] = (nc*ac).sum(axis=1)/denom
        out[name+'shape_change'] = np.mean(abs(v-av), axis=1)/ascale
        out[name+'history_weighted_relative'] = ((histogram*v).sum(axis=1)-v.mean(axis=1))/scale
        out[name+'history_signed_change'] = (histogram*(c-a)).sum(axis=1)/ascale
    result = pd.DataFrame(out, dtype='float32')
    result.loc[anchor < 0, :] = np.nan
    result['previous_state'] = np.where(anchor >= 0, np.minimum(lag, 4).astype(str), 'missing')
    return result


def _classifier(seed):
    from catboost import CatBoostClassifier
    return CatBoostClassifier(
        iterations=1000, depth=5, learning_rate=.045, l2_leaf_reg=50,
        task_type='GPU', devices='0', gpu_ram_part=.55, thread_count=4,
        random_seed=seed, verbose=500, allow_writing_files=False)


def fit(x, y, columns, kind, seed=20261007):
    xx = x[columns].copy()
    for c in ['indicator', 'previous_state']:
        xx[c] = xx[c].astype(str)
    sizes = x.groupby('group', observed=True).group.transform('size').to_numpy(float)
    weight = 1/np.sqrt(sizes)
    weight /= weight.mean()
    target = np.minimum(y, 4).astype(int)
    if kind == 'aligned':
        model = _classifier(seed)
        model.set_params(loss_function='MultiClass')
        model.fit(xx, target, cat_features=['indicator', 'previous_state'], sample_weight=weight)
        models = [model]
    elif kind == 'transition':
        last = x.h_last.to_numpy(float)
        available = np.isfinite(last)
        persist = target == last
        stay = _classifier(seed)
        stay.set_params(loss_function='Logloss')
        stay.fit(xx.loc[available], persist[available].astype(int),
                 cat_features=['indicator', 'previous_state'], sample_weight=weight[available])
        switch = _classifier(seed+1)
        switch.set_params(loss_function='MultiClass')
        changed = available & ~persist
        switch.fit(xx.loc[changed], target[changed],
                   cat_features=['indicator', 'previous_state'], sample_weight=weight[changed])
        models = [stay, switch]
    else:
        raise ValueError(kind)
    return dict(kind=kind, models=models, columns=columns, seed=seed,
                short_rate=float(np.mean(y <= 3)))


def probabilities(bundle, x):
    xx = x[bundle['columns']].copy()
    for c in ['indicator', 'previous_state']:
        xx[c] = xx[c].astype(str)
    if bundle['kind'] == 'aligned':
        p = bundle['models'][0].predict_proba(xx)
    else:
        stay = bundle['models'][0].predict_proba(xx)[:, 1]
        switch = bundle['models'][1]
        p = np.zeros((len(xx), 5))
        p[:, switch.classes_.astype(int)] = switch.predict_proba(xx)
        last = x.h_last.fillna(4).to_numpy(int)
        p[np.arange(len(p)), last] = 0.
        p /= np.maximum(p.sum(axis=1, keepdims=True), 1e-12)
        p *= (1-stay[:, None])
        p[np.arange(len(p)), last] = stay
    if p.shape != (len(xx), 5) or not np.isfinite(p).all():
        raise ValueError('Invalid V12 probabilities')
    return p
