"""Forecast from frozen label histories and changes in measured response curves.

All label-derived quantities use dates <= the supplied origin, strictly before
the predicted date. A well without training history has missing history inputs.
"""
import numpy as np
import pandas as pd

from .short_v3 import short_profiles

INDICATORS = ['LIQ_PROD_DAILY', 'MAX_TUBING_PRES', 'OIL_PROD_DAILY', 'WATER_CUT', 'WH_TEMP']


def batch_context(requests, inputs):
    """Summarize observed curve trajectories inside a single supplied batch.

    The reference rows contain identifiers and measured-input features only.
    Training and validation batches are passed separately by the caller.
    """
    req = requests.reset_index(drop=True)
    date = pd.to_datetime(req.PROD_DATE, format='mixed').to_numpy('datetime64[D]')
    cols = [c for c in inputs if c.startswith(('profile_', 'cc_fftr_', 'nc_ffill_s1_w90', 'nc_zero_s1_w90', 'xi_', 'yp_'))]
    arr = inputs[cols].to_numpy('float32')
    parts = []
    for horizon in [15, 45]:
        picked = np.zeros(len(req), dtype=int)
        for _, z in req.groupby(['WELL_GROUP_NAME', 'PROD_INDICATOR']):
            idx = z.index.to_numpy()
            idx = idx[np.argsort(date[idx])]
            pos = np.searchsorted(date[idx], date[idx]+np.timedelta64(horizon, 'D'), side='right')-1
            picked[idx] = idx[pos]
        future = pd.DataFrame(arr[picked], columns=[f'context{horizon}_'+c for c in cols])
        future[f'context{horizon}_available'] = (date[picked]-date).astype(int)
        parts.append(future)
    return pd.concat(parts, axis=1)


def input_features(features, history_columns):
    cols = list(dict.fromkeys([c for c in history_columns if c != 'indicator'] + [
        c for c in features if c.startswith(('xi_', 'yp_', 'x_mean', 'y_mean'))]))
    base = features[cols].reset_index(drop=True).copy()
    profile = short_profiles(features)
    curves = {}
    for prefix in [f'cc_fftr_w{w}_l' for w in [60, 90, 120]] + [
            f'nc_{fill}_s1_w90_v' for fill in ['ffill', 'zero']]:
        arr = features[[prefix + str(j) for j in range(46)]].to_numpy(float)
        v = abs(arr)
        scale = np.std(v, axis=1) + .01
        for lo, hi in [(0, 4), (4, 10), (10, 20), (20, 30), (30, 46)]:
            curves[prefix + 'max_' + str(lo)] = v[:, lo:hi].max(axis=1)
            curves[prefix + 'rel_' + str(lo)] = (v[:, lo:hi].max(axis=1) - v.mean(axis=1)) / scale
        curves[prefix + 'lag'] = v.argmax(axis=1)
    return pd.concat([base, profile, pd.DataFrame(curves)], axis=1).astype('float32')


def history_matrix(requests, inputs, reference, reference_inputs, cutoffs):
    req = requests.reset_index(drop=True)
    ref = reference.reset_index(drop=True)
    dates = pd.to_datetime(req.PROD_DATE, format='mixed').to_numpy('datetime64[D]')
    rd = pd.to_datetime(ref.PROD_DATE, format='mixed').to_numpy('datetime64[D]')
    cut = np.broadcast_to(np.asarray(cutoffs, dtype='datetime64[D]'), (len(req),))
    if np.any(cut >= dates):
        raise ValueError('Every history cutoff must be earlier than its request date')
    labels = ref.OPTIMAL_LAG_DAYS.to_numpy(float)
    if not np.isfinite(labels).all():
        raise ValueError('Reference labels must be observed training labels')
    y5 = np.minimum(labels, 4)
    mapping = {k: v.index.to_numpy() for k, v in ref.groupby(['WELL_GROUP_NAME', 'PROD_INDICATOR'])}
    names = ['last', 'last_days', 'count', 'span', 'age', 'last2', 'last3', 'last5', 'last10',
             'run_days', 'run_count', 'last_true']
    for window in [3, 10, 30, 10000]:
        names += [f'count{window}_p{k}' for k in range(5)]
        names += [f'count{window}_changes', f'count{window}_longmean']
    for days in [14, 45, 90, 180]:
        names += [f'days{days}_n'] + [f'days{days}_p{k}' for k in range(5)]
    names += [f'other{j}_{s}' for j in range(5) for s in ['last', 'age', 'short', 'zero', 'three']]
    hist = np.full((len(req), len(names)), np.nan, dtype='float32')
    anchor = np.full(len(req), -1, dtype=int)
    for (group, indicator), rows in req.groupby(['WELL_GROUP_NAME', 'PROD_INDICATOR']):
        target = rows.index.to_numpy()
        indices = mapping.get((group, indicator), np.array([], dtype=int))
        indices = indices[np.argsort(rd[indices])]
        dd, yy, yt = rd[indices], y5[indices], labels[indices]
        positions = np.searchsorted(dd, cut[target], side='right') - 1
        valid = positions>=0
        outrow, p = target[valid], positions[valid]
        if len(p):
            anchor[outrow] = indices[p]
            state_change = np.r_[False, yy[1:]!=yy[:-1]]
            run_start = np.maximum.accumulate(np.where(state_change, np.arange(len(yy)), 0))[p]
            cumulative = np.vstack([np.zeros((1, 5)), np.cumsum(yy[:, None]==np.arange(5), axis=0)])
            change_cum = np.r_[0, np.cumsum(state_change)]
            long_sum = np.r_[0, np.cumsum(np.where(yt>3, yt, 0))]
            long_count = np.r_[0, np.cumsum(yt>3)]
            pieces = [yy[p], (dates[outrow]-dd[p]).astype(int), p+1,
                      (dd[p]-dd[0]).astype(int), (dates[outrow]-dd[0]).astype(int),
                      yy[np.maximum(0, p-1)], yy[np.maximum(0, p-2)],
                      yy[np.maximum(0, p-4)], yy[np.maximum(0, p-9)],
                      (dd[p]-dd[run_start]).astype(int), p-run_start+1, yt[p]]
            for window in [3, 10, 30, 10000]:
                start = np.maximum(0, p-window+1)
                counts = p+1-start
                pp = (cumulative[p+1]-cumulative[start])/counts[:, None]
                pieces.extend(pp.T)
                nc = long_count[p+1]-long_count[start]
                pieces += [(change_cum[p+1]-change_cum[start+1])/np.maximum(1, counts-1),
                           np.divide(long_sum[p+1]-long_sum[start], nc, out=np.full(len(p), np.nan), where=nc>0)]
            for days in [14, 45, 90, 180]:
                start = np.searchsorted(dd, cut[outrow]-np.timedelta64(days, 'D'))
                counts = p+1-start
                pp = np.divide(cumulative[p+1]-cumulative[start], counts[:, None],
                               out=np.full((len(p), 5), np.nan), where=counts[:, None]>0)
                pieces.append(counts)
                pieces.extend(pp.T)
            hist[outrow, :len(pieces)] = np.column_stack(pieces)
        # Cross-indicator history is frozen to the same origin, never today's targets.
        offset = len(names)-25
        for j, other in enumerate(INDICATORS):
            oi = mapping.get((group, other))
            if oi is None:
                continue
            oi = oi[np.argsort(rd[oi])]
            od, oy = rd[oi], y5[oi]
            op = np.searchsorted(od, cut[target], side='right')-1
            valid = op>=0
            outrow, p = target[valid], op[valid]
            start = np.maximum(0, p-9)
            cumulative = np.vstack([np.zeros((1, 3)), np.cumsum(np.column_stack([oy<4, oy==0, oy==3]), axis=0)])
            means = (cumulative[p+1]-cumulative[start])/(p+1-start)[:, None]
            hist[outrow, offset+j*5:offset+(j+1)*5] = np.column_stack([oy[p], (dates[outrow]-od[p]).astype(int), means])
    now = inputs.reset_index(drop=True)
    # History comparison includes small-lag curve shapes, not just production scale.
    compare = [c for c in now if c.startswith(('profile_', 'x_mean', 'y_mean', 'xi_', 'yp_'))
               or c.endswith(('_gap', '_lag'))]
    av = reference_inputs[compare].to_numpy('float32')
    old = av[np.maximum(anchor, 0)].copy()
    old[anchor<0] = np.nan
    current = now[compare].to_numpy('float32')
    diff = current-old
    denom = abs(current)+abs(old)+.1
    diff = np.where(np.asarray([c.startswith(('x_', 'y_')) for c in compare])[None, :], diff/denom, diff)
    result = pd.concat([now, pd.DataFrame(hist, columns=['h_'+n for n in names]),
                        pd.DataFrame(diff, columns=['delta_'+c for c in compare])], axis=1)
    result['indicator'] = req.PROD_INDICATOR.astype(str)
    result['group'] = req.WELL_GROUP_NAME.astype(str)
    result['horizon'] = (dates-cut).astype(int).astype('float32')
    return result.replace([np.inf, -np.inf], np.nan)


def xgb_values(x,categories):
    numeric=x[[c for c in x if c not in categories]].to_numpy('float32')
    parts=[numeric]
    for c,levels in categories.items():
        codes=pd.Categorical(x[c],categories=levels).codes
        parts.append((codes[:,None]==np.arange(len(levels))[None,:]).astype('float32'))
    return np.column_stack(parts)


def fit(x, y, kind='lgb', seed=20260921):
    from lightgbm import LGBMClassifier
    # Group identity is optional; portable candidates must learn transferable state changes.
    use_group = kind.endswith('_group')
    columns = [c for c in x if use_group or c!='group']
    x = x[columns].copy(deep=False)
    categories = {c: sorted(x[c].astype(str).unique()) for c in ['group', 'indicator'] if c in x}
    for c, levels in categories.items():
        x[c] = pd.Categorical(x[c], categories=levels)
    params = dict(n_estimators=650, learning_rate=.04, num_leaves=23, max_depth=6,
                  min_child_samples=180, colsample_bytree=.8, reg_lambda=25,
                  n_jobs=4, random_state=seed, verbosity=-1, deterministic=True, force_col_wise=True)
    risk_inverse = None
    if 'short' in kind:
        from catboost import CatBoostRegressor
        for c in categories:
            x[c] = x[c].astype(str)
        mask = y<=3
        target = (y[mask,None]<=np.arange(3)[None,:]).astype(float)
        model = CatBoostRegressor(iterations=1000,depth=6,learning_rate=.055,l2_leaf_reg=25,
                                  loss_function='MultiRMSE',task_type='GPU',devices='0',gpu_ram_part=.55,
                                  boosting_type='Plain',
                                  thread_count=4,random_seed=seed,verbose=250,allow_writing_files=False)
        model.fit(x.loc[mask],target,cat_features=list(categories))
        models = [model]
    elif 'risk' in kind:
        from catboost import CatBoostRegressor
        for c in categories:
            x[c] = x[c].astype(str)
        values = np.arange(5)
        rate = float(np.mean(y<=3))
        cost = np.where(values<4, 9/rate, .2/(1-rate))[:, None]*abs(values[:, None]-values[None, :])
        cost += 60*((values[:, None]<4)!=(values[None, :]<4))
        cost = (cost-cost.mean(axis=1,keepdims=True))/100
        risk_inverse = np.linalg.pinv(np.column_stack([cost, np.ones(5)]))
        target = cost[np.minimum(y,4)]
        model = CatBoostRegressor(iterations=1000, depth=6, learning_rate=.055, l2_leaf_reg=25,
                                  loss_function='MultiRMSE', task_type='GPU', devices='0', gpu_ram_part=.55,
                                  thread_count=4, random_seed=seed, verbose=250, allow_writing_files=False)
        model.fit(x, target, cat_features=list(categories))
        models = [model]
    elif kind.startswith('cat'):
        from catboost import CatBoostClassifier
        for c in categories:
            x[c] = x[c].astype(str)
        binary = 'binary' in kind
        model = CatBoostClassifier(iterations=1200 if binary else 1000, depth=6, learning_rate=.055, l2_leaf_reg=25,
                                   loss_function='Logloss' if binary else 'MultiClass', task_type='GPU', devices='0', gpu_ram_part=.65,
                                   thread_count=4, random_seed=seed, verbose=250, allow_writing_files=False)
        model.fit(x, (y>3).astype(int) if binary else np.minimum(y, 4), cat_features=list(categories))
        models = [model]
    elif kind.startswith('xgb'):
        from xgboost import XGBClassifier
        model=XGBClassifier(n_estimators=700,max_depth=4,learning_rate=.04,min_child_weight=40,
                            reg_lambda=35,reg_alpha=.2,colsample_bytree=.7,subsample=.8,max_bin=64,
                            tree_method='hist',device='cuda',enable_categorical=True,n_jobs=3,
                            objective='multi:softprob',random_state=seed,verbosity=1)
        encoded=xgb_values(x,categories) if kind.startswith('xgb2') else x
        model.fit(encoded,np.minimum(y,4))
        model.set_params(device='cpu')
        models=[bytes(model.get_booster().save_raw(raw_format='json'))] if kind.startswith('xgb2') else [model]
    elif kind.startswith('ordinal'):
        models = [LGBMClassifier(**params).fit(x, (np.minimum(y, 4)<=k).astype(int),
                   categorical_feature=list(categories)) for k in range(4)]
    else:
        models = [LGBMClassifier(**params).fit(x, np.minimum(y, 4), categorical_feature=list(categories))]
    return dict(kind=kind, models=models, categories=categories, columns=columns, short_rate=float(np.mean(y<=3)),risk_inverse=risk_inverse)


def probabilities(model, x):
    xx = x[model['columns']].copy()
    for c, levels in model['categories'].items():
        xx[c] = xx[c].astype(str) if model['kind'].startswith('cat') else pd.Categorical(xx[c], categories=levels)
    if model['kind'].startswith('xgb2'):
        import xgboost as xgb
        booster=xgb.Booster(model_file=bytearray(model['models'][0]))
        booster.set_param({'device':'cpu','nthread':3})
        return booster.predict(xgb.DMatrix(xgb_values(xx,model['categories'])))
    if 'short' in model['kind']:
        cdf = np.sort(np.clip(model['models'][0].predict(xx),0,1),axis=1)
        return np.diff(np.column_stack([np.zeros(len(xx)),cdf,np.ones(len(xx))]),axis=1)
    if 'risk' in model['kind']:
        risks = model['models'][0].predict(xx)
        p = np.column_stack([risks, np.ones(len(xx))])@model['risk_inverse']
        p = np.maximum(p, 1e-8)
        return p/p.sum(axis=1,keepdims=True)
    if model['kind'].startswith('ordinal'):
        cdf = np.sort(np.column_stack([m.predict_proba(xx)[:, 1] for m in model['models']]), axis=1)
        return np.diff(np.column_stack([np.zeros(len(xx)), cdf, np.ones(len(xx))]), axis=1)
    return model['models'][0].predict_proba(xx)
