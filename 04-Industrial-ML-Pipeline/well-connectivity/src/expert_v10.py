"""Forecast-horizon and target-resolution experiments on fixed per-row inputs."""
import numpy as np
import pandas as pd

HORIZONS = {'horizon': [15, 45, 90], 'distribution': [7, 30, 75], 'specialist': [7, 30, 75], 'observed': [7, 30, 75]}


def classes(y, kind):
    y = np.asarray(y, int)
    if kind != 'distribution':
        return np.minimum(y, 4)
    # Preserve substructure inside the heterogeneous 4-45 class.
    return np.where(y <= 3, y, np.where(y <= 8, 4, np.where(y <= 20, 5, np.where(y <= 35, 6, 7))))


def fit(x, y, columns, kind, seed=20260923):
    from catboost import CatBoostClassifier
    xx = x[columns].copy()
    xx['indicator'] = xx.indicator.astype(str)
    sizes = x.groupby('group', observed=True).group.transform('size').to_numpy(float)
    weights = 1 / np.sqrt(sizes)
    weights /= weights.mean()
    target = classes(y, kind)
    models = {}
    subsets = {s: xx.indicator.eq(s).to_numpy() for s in sorted(xx.indicator.unique())} if kind == 'specialist' else {'all': np.ones(len(xx), bool)}
    for name, subset in subsets.items():
        model = CatBoostClassifier(iterations=1100, depth=5, learning_rate=.045, l2_leaf_reg=50,
            loss_function='MultiClass', task_type='GPU', devices='0', gpu_ram_part=.55,
            thread_count=4, random_seed=seed, verbose=500, allow_writing_files=False)
        print('FIT', kind, name, int(subset.sum()), flush=True)
        model.fit(xx.loc[subset], target[subset], cat_features=['indicator'], sample_weight=weights[subset])
        models[name] = model
    return dict(kind=kind, columns=columns, models=models, seed=seed, short_rate=float(np.mean(y<=3)))


def probabilities(model, x):
    xx = x[model['columns']].copy()
    xx['indicator'] = xx.indicator.astype(str)
    result = np.zeros((len(xx), 5))
    for name, estimator in model['models'].items():
        mask = np.ones(len(xx), bool) if name == 'all' else xx.indicator.eq(name).to_numpy()
        if not mask.any():
            continue
        p = estimator.predict_proba(xx.loc[mask])
        row = np.flatnonzero(mask)
        for j, cls in enumerate(estimator.classes_):
            result[row, min(int(cls), 4)] += p[:, j]
    if not np.allclose(result.sum(axis=1), 1) or not np.isfinite(result).all():
        raise ValueError('Invalid V10 probabilities')
    return result
