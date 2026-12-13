"""Compact experts selected using only a fitted, same-origin V7 model."""
import numpy as np
import pandas as pd


def select_columns(reference_expert, count=128):
    importance = reference_expert['models'][0].get_feature_importance()
    ranked = np.argsort(-importance, kind='stable')
    columns = [reference_expert['columns'][i] for i in ranked[:count]]
    return list(dict.fromkeys(columns + ['indicator', 'h_last', 'h_last_days', 'horizon']))


def fit(x, y, columns, kind, seed=20260922):
    xx = x[columns].copy()
    levels = sorted(xx.indicator.astype(str).unique())
    target = np.minimum(y, 4).astype(int)
    weights = None
    if kind == 'cat_balanced':
        # A square-root correction moderates unequal label coverage by well.
        sizes = x.groupby('group', observed=True).group.transform('size').to_numpy(float)
        weights = 1 / np.sqrt(sizes)
        weights /= weights.mean()
    if kind.startswith('cat_'):
        from catboost import CatBoostClassifier
        xx['indicator'] = xx.indicator.astype(str)
        model = CatBoostClassifier(
            iterations=1000, depth=5, learning_rate=.045, l2_leaf_reg=50,
            loss_function='MultiClass', task_type='GPU', devices='0',
            gpu_ram_part=.55, thread_count=4, random_seed=seed,
            verbose=250, allow_writing_files=False)
        model.fit(xx, target, cat_features=['indicator'], sample_weight=weights)
    elif kind == 'lgb_compact':
        from lightgbm import LGBMClassifier
        xx['indicator'] = pd.Categorical(xx.indicator, categories=levels)
        model = LGBMClassifier(
            n_estimators=700, learning_rate=.035, num_leaves=15, max_depth=5,
            min_child_samples=250, colsample_bytree=.85, reg_lambda=50,
            extra_trees=True, n_jobs=4, random_state=seed, verbosity=-1,
            deterministic=True, force_col_wise=True)
        model.fit(xx, target, categorical_feature=['indicator'])
    else:
        raise ValueError(kind)
    return dict(kind=kind, model=model, columns=columns, levels=levels,
                seed=seed, short_rate=float(np.mean(y <= 3)))


def probabilities(bundle, x):
    xx = x[bundle['columns']].copy()
    if bundle['kind'].startswith('cat_'):
        xx['indicator'] = xx.indicator.astype(str)
    else:
        xx['indicator'] = pd.Categorical(xx.indicator, categories=bundle['levels'])
    result = bundle['model'].predict_proba(xx)
    if result.shape[1] != 5 or not np.isfinite(result).all():
        raise ValueError('Expected five finite class probabilities')
    return result
