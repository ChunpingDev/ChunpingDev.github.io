"""Deterministic, group-aware fracture-response forecasting.

Future inputs are restricted to the fields retained in the supplied test files.
All production-dependent history features stop at the forecast origin.
"""
from pathlib import Path
import re
import numpy as np
import pandas as pd

SEED = 20260918
HORIZON = 12
EPS = 1e-6
KNOWN = ['SCTS', 'BJ', 'CC', 'CC1', 'PL', 'YY', 'TY']
HISTORY = ['RCYL', 'RCYL1', 'HS', 'SCTS', 'PL', 'BX', 'YY', 'TY',
           'LY', 'CMD', 'CCJHWND', 'CCYND', 'SXDL', 'XXDL']
OP_NAMES = ['WELL_ID', 'date', 'layer', 'interval', 'sand_h', 'effective_h',
            'perm', 'upper', 'lower', 'temperature', 'mode', 'sand_volume']


def read_csv(path):
    for enc in ['utf-8-sig', 'gb18030']:
        try:
            return pd.read_csv(path, encoding=enc)
        except UnicodeDecodeError:
            pass
    raise ValueError(f'Unsupported encoding: {path}')


def load_data(data_dir):
    root = Path(data_dir)
    if not (root / 'test_data').exists() and (root / 'data' / 'test_data').exists():
        root = root / 'data'
    wells = {}
    for split in ['train', 'test']:
        for p in sorted((root / (split + '_data')).glob('*.csv')):
            d = read_csv(p)
            d['date'] = pd.to_datetime(d.NY)
            d = d.sort_values('date').reset_index(drop=True)
            assert d.WELL_ID.nunique() == 1 and str(d.WELL_ID.iloc[0]) == p.stem
            assert not d.date.duplicated().any()
            wells[p.stem] = (split, d)
    op = read_csv(root / '压裂操作方案.csv')
    op.columns = OP_NAMES
    op['date'] = pd.to_datetime(op.date)
    layers = read_csv(root / '层位.csv')
    return wells, op, layers


def metric(y, pred, horizon, groups):
    """Exact official metric: no extra factor 2 and no weight normalization."""
    y, pred, horizon = np.asarray(y), np.asarray(pred), np.asarray(horizon)
    if not np.isfinite(y).all() or not np.isfinite(pred).all():
        raise ValueError('Missing/non-finite labels or predictions')
    e = np.abs(y - pred) / (np.abs(y) + np.abs(pred) + EPS)
    t = pd.DataFrame({'g': groups, 'e': e * 0.5 ** horizon})
    per = 100 * (1 - t.groupby('g', sort=True).e.sum())
    return float(per.mean()), per


def fracture_ends(d):
    flag = d.CSLB.fillna('').str.contains('压裂').to_numpy()
    return np.flatnonzero(flag & ~np.r_[flag[1:], False]).tolist()


def _safe(v, default=np.nan):
    try:
        v = float(v)
        return v if np.isfinite(v) else default
    except (ValueError, TypeError):
        return default


def static_features(wid, op, layers):
    """No outcomes used. Permeability mixed units normalized by observed scale."""
    g = layers.loc[layers.WELL_ID.eq(wid)].copy()
    f = {'geo_n': len(g)}
    for name, subset in [('all', g), ('open', g.loc[g.SKQK.eq(1)]),
                         ('s2', g.loc[g.YCZMC.eq('S2')])]:
        f[f'geo_{name}_n'] = len(subset)
        for c in ['SYHD', 'YXHD', 'STL', 'DCXH', 'KXD', 'HSBHD', 'SFSBHD', 'CCCD', 'SYDS']:
            v = pd.to_numeric(subset[c], errors='coerce')
            f[f'geo_{name}_{c}_mean'] = v.mean()
            if c in ['YXHD', 'DCXH', 'SYHD']:
                f[f'geo_{name}_{c}_sum'] = v.sum(min_count=1)
        if len(subset):
            f[f'geo_{name}_channel'] = subset.XB.eq('H').mean()
            f[f'geo_{name}_flood'] = subset.SYJSJG.eq('G').mean()
    return f


def operation_features(wid, date, op):
    # Plan only applies to this operation; never apply a future plan to an earlier event.
    g = op.loc[op.WELL_ID.eq(wid)]
    f = {'op_matches': 0}
    if g.empty:
        return f
    # A well may be fractured more than once. Match the plan to the current
    # event month instead of silently reusing (or rejecting) its first plan.
    g = g.loc[g.date.dt.to_period('M').eq(date.to_period('M'))]
    if g.empty:
        return f
    f['op_matches'] = 1
    f['op_day'] = g.date.min().day
    for c in OP_NAMES[4:10] + ['sand_volume']:
        # Some cells contain two values/ranges: leave ambiguous cells missing.
        v = pd.to_numeric(g[c], errors='coerce')
        if c == 'perm':
            v = v.where(v <= 10, v / 1000)
        f[f'op_{c}_mean'] = v.mean()
        if c == 'sand_volume':
            f[f'op_{c}_sum'] = v.sum(min_count=1)
    # Repeated rows represent separate sand stages, but duplicate thicknesses
    # must not be summed as if they were distinct geological intervals.
    unique = g.drop_duplicates(subset=['layer', 'interval'])
    f['op_intervals'] = len(unique)
    for c in ['sand_h', 'effective_h']:
        f[f'op_{c}_sum'] = pd.to_numeric(unique[c], errors='coerce').sum(min_count=1)
    return f


def completion_day(d, origin, opf):
    if opf.get('op_matches'):
        return float(opf['op_day'])
    note = str(d.BZ.iloc[origin])
    # Dates preceding an operation crew or fracture operation; ignore pump sizes,
    # well depths and production-related numbers elsewhere in the note.
    found = []
    pat = r'(\d{1,2})\s*(?:[-－—至~]\s*(\d{1,2})\s*)?日([^,，;；]{0,45})'
    for m in re.finditer(pat, note):
        end = int(m.group(2) or m.group(1))
        if 1 <= end <= 31 and ('队' in m.group(3) or '压裂' in m.group(3) or '压后下泵' in m.group(3)):
            found.append(end)
    return float(max(found)) if found else np.nan


def history_features(wid, d, origin, op, geo):
    hist = d.iloc[:origin + 1]
    date = hist.date.iloc[-1]
    opf = operation_features(wid, date, op)
    f = dict(geo)
    f.update(opf)
    ends = [v for v in fracture_ends(hist)]
    is_event = bool(ends and ends[-1] == origin)
    day = completion_day(d, origin, opf) if is_event else np.nan
    f.update(origin_year=date.year, origin_month=date.month, history_months=len(hist),
             event_now=int(is_event), event_count=len(ends),
             months_since_event=origin - ends[-1] if ends else 100,
             frac_day=day, frac_day_fraction=day / date.days_in_month,
             frac_multi=int('多' in str(hist.CSLB.iloc[-1])))
    for c in HISTORY:
        v = pd.to_numeric(hist[c], errors='coerce')
        for lag in [0, 1, 2, 3, 5, 11]:
            f[f'{c}_lag{lag}'] = _safe(v.iloc[-lag - 1]) if len(v) > lag else np.nan
        for n in [3, 6, 12]:
            a = v.iloc[-n:]
            f[f'{c}_mean{n}'] = a.mean()
            if c in ['RCYL', 'RCYL1', 'HS']:
                f[f'{c}_std{n}'] = a.std()
                f[f'{c}_premean{n}'] = v.iloc[-n-1:-1].mean()
        for lag in [1, 3]:
            a, b = f[f'{c}_lag0'], f[f'{c}_lag{lag}']
            f[f'{c}_delta{lag}'] = a - b
    oil = _safe(hist.RCYL.iloc[-1], 0)
    # SCTS is production days, so the observed daily rate mixes pre- and
    # post-operation production in late-completion months.
    production_days = _safe(hist.SCTS.iloc[-1], date.days_in_month)
    after_days = min(production_days, date.days_in_month - day) if np.isfinite(day) else production_days
    f['after_days'] = max(after_days, 0)
    f['after_fraction'] = np.clip(after_days / max(production_days, .1), 0, 1)
    for c in ['RCYL', 'RCYL1']:
        last = _safe(hist[c].iloc[-1], 0)
        pre = _safe(hist[c].iloc[-2], last)
        for shrink in [5, 15]:
            den = max(after_days, 0) + shrink
            post = (last * (production_days + shrink) - pre * max(production_days - after_days, 0)) / den
            f[f'{c}_post{shrink}'] = np.clip(post, .05, max(last, pre, .1) * 6)
    f['last_positive'] = oil if oil > 0 else _safe(hist.RCYL.loc[hist.RCYL.gt(0)].iloc[-1] if hist.RCYL.gt(0).any() else 0, 0)
    return f


def event_rows(wid, d, origin, op, geo, sample_type='event'):
    assert origin + HORIZON < len(d)
    f = history_features(wid, d, origin, op, geo)
    result = []
    for h in range(1, HORIZON + 1):
        nxt = d.iloc[origin + h]
        r = dict(f)
        r.update(h=h, h_log=np.log1p(h), target_month=nxt.date.month,
                 target_sin=np.sin(2*np.pi*nxt.date.month/12),
                 target_cos=np.cos(2*np.pi*nxt.date.month/12))
        for c in KNOWN:
            a, b = _safe(nxt[c]), _safe(d[c].iloc[origin])
            r[f'future_{c}'] = a
            r[f'change_{c}'] = a - b
            if c == 'PL':
                r['pl_ratio'] = np.clip(a / max(b, 1), .1, 10)
        r['future_active'] = int(_safe(nxt.SCTS, 1) > 0)
        note = str(nxt.BZ)
        r['future_workover'] = int(any(s in note for s in ['队', '检泵', '作业']))
        r['future_frac'] = int('压裂' in str(nxt.CSLB))
        r.update(well=wid, origin=origin, event_id=f'{wid}_{origin}',
                 sample_type=sample_type, NY=nxt.date.strftime('%Y/%m/%d'),
                 y=_safe(nxt.RCYL))
        result.append(r)
    return result


def build_dataset(data_dir, augment=False, include_train=True):
    wells, op, la = load_data(data_dir)
    out = []
    primary = {}
    for wid, (split, d) in wells.items():
        if split == 'train' and not include_train:
            continue
        geo = static_features(wid, op, la)
        if split == 'test':
            idx = np.flatnonzero(d.RCYL.isna())
            assert len(idx) == 12 and np.array_equal(idx, np.arange(len(d)-12, len(d)))
            out.extend(event_rows(wid, d, idx[0]-1, op, geo, 'test'))
            continue
        ends = [i for i in fracture_ends(d) if i >= 6 and i + 12 < len(d)]
        for e in ends:
            rows = event_rows(wid, d, e, op, geo)
            if np.isfinite([r['y'] for r in rows]).all():
                out.extend(rows)
        plan = op.loc[op.WELL_ID.eq(wid), 'date'].min()
        main = [e for e in ends if d.date.iloc[e].to_period('M') == plan.to_period('M')]
        primary[wid] = f'{wid}_{main[0] if main else ends[-1]}'
        if augment:
            for e in range(18, len(d)-12, 3):
                if e not in ends:
                    rows = event_rows(wid, d, e, op, geo, 'ordinary')
                    if np.isfinite([r['y'] for r in rows]).all():
                        out.extend(rows)
    data = pd.DataFrame(out)
    data['primary'] = [eid == primary.get(wid) for wid, eid in zip(data.well, data.event_id)]
    data = data.replace([np.inf, -np.inf], np.nan)
    return data


META = ['well', 'origin', 'event_id', 'sample_type', 'NY', 'y', 'primary']


def features(data, mode='core'):
    # Auxiliary supervised targets may exist in research caches. Never infer
    # eligibility merely by numeric dtype or a blacklist of one target name.
    safe_exact = {'origin_year','origin_month','history_months','event_now',
        'event_count','months_since_event','frac_day','frac_day_fraction',
        'frac_multi','after_days','after_fraction','last_positive','h','h_log',
        'target_month','target_sin','target_cos','pl_ratio'}
    safe_prefix = tuple(c+'_' for c in HISTORY) + ('geo_','op_','future_','change_')
    cols = [c for c in data if c in safe_exact or c.startswith(safe_prefix)]
    if mode == 'core':
        cols = [c for c in cols if not c.startswith(('geo_', 'op_'))]
    elif mode == 'compact':
        prefix = ('RCYL_', 'RCYL1_', 'HS_', 'PL_', 'future_', 'change_')
        keep = ['h', 'h_log', 'origin_month', 'target_month', 'event_now',
                'months_since_event', 'frac_day', 'frac_day_fraction', 'after_fraction',
                'after_days', 'frac_multi', 'pl_ratio', 'event_count']
        cols = [c for c in cols if c.startswith(prefix) or c in keep]
    return data[cols].astype(float).fillna(-999)


def baseline(data, kind='last', shrink=15, power=0):
    oil = np.maximum(data.RCYL_lag0.to_numpy(float), 0)
    if kind == 'mean3':
        oil = data.RCYL_mean3.to_numpy(float)
    elif kind == 'post':
        oil = data[f'RCYL_post{shrink}'].to_numpy(float)
    oil = np.where(np.isfinite(oil), oil, data.last_positive.to_numpy(float))
    if power:
        oil = oil * np.power(data.pl_ratio.fillna(1).to_numpy(float), power)
    return np.maximum(oil, 0) * data.future_active.to_numpy(float)
