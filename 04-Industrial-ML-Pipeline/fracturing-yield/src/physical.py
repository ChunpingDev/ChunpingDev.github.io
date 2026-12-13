"""Input-only event mixing and within-month pump features.

No future production, liquid, water-cut or aggregate production is accessed.
"""
import re
import numpy as np
import pandas as pd
from .core import load_data, features, baseline


def number(v, default=np.nan):
    try:
        f = float(v)
        return f if np.isfinite(f) else default
    except (ValueError, TypeError):
        return default


def pump_average(row):
    """Treat PL as a month-end setting; integrate dated stroke-rate changes.

    This is an explicitly validated hypothesis, not an assumed measurement law.
    """
    pl = number(row.PL)
    note = str(row.BZ)
    pattern = r'(\d{1,2})日(?:上调|下调|调|核实)冲次\s*(\d+(?:\.\d+)?)\s*[-－—一至~]\s*(\d+(?:\.\d+)?)'
    changes = [(int(m[0]), float(m[1]), float(m[2])) for m in re.findall(pattern, note)]
    changes = sorted([c for c in changes if 1 <= c[0] <= row.date.days_in_month and c[1] > 0 and c[2] > 0])
    if not changes or not np.isfinite(pl) or pl <= 0:
        return pl
    end_rate = changes[-1][2]
    rate, prev, integral = changes[0][1], 1, 0.
    for day, before, after in changes:
        integral += (day - prev) * rate
        rate, prev = after, day
    integral += (row.date.days_in_month + 1 - prev) * rate
    return pl * np.clip(integral / row.date.days_in_month / end_rate, .15, 6.)


def enrich(data, data_dir):
    wells, _, _ = load_data(data_dir)
    extra = {}
    for (wid, origin), group in data.groupby(['well', 'origin'], sort=False):
        d = wells[wid][1]
        origin = int(origin)
        hist = d.iloc[:origin + 1]
        last = hist.iloc[-1]
        f = {}
        flags = hist.CSLB.fillna('').str.contains('压裂').to_numpy()
        start = origin
        if flags[-1]:
            while start > 0 and flags[start-1]:
                start -= 1
        f['x_event_length'] = origin - start + 1 if flags[-1] else 0
        pre = hist.iloc[max(start-1, 0)]
        f['x_pre_event_oil'] = number(pre.RCYL)
        f['x_pre_event_liq'] = number(pre.RCYL1)
        f['x_origin_pl_avg'] = pump_average(last)
        note = str(last.BZ)
        for key, terms in {
            'no_liquid':['无液', '不出液'], 'repair':['大修', '整形', '套损'],
            'failure':['卡泵', '拔不动', '终止', '漏失'], 'waterblock':['堵水', '封堵'],
            'waiting':['待装机', '待连井口', '待下泵'], 'intermittent':['间抽'],
        }.items():
            f['x_note_' + key] = float(any(t in note for t in terms))
        for c in ['RCYL', 'RCYL1', 'PL', 'YY', 'TY']:
            a = pd.to_numeric(hist[c], errors='coerce').to_numpy(float)
            for n in [3, 6]:
                good = a[-n:][np.isfinite(a[-n:])]
                f[f'x_{c}_median{n}'] = np.median(good) if len(good) else np.nan
            if c in ['RCYL', 'RCYL1']:
                prior = a[max(0,start-3):start]
                f[f'x_{c}_preevent3'] = np.nanmedian(prior) if len(prior) and np.isfinite(prior).any() else number(a[-1], 0)
        lastoil = number(last.RCYL, 0)
        lastliq = number(last.RCYL1, 0)
        f['x_last_cut'] = lastoil / max(lastliq, .1)
        f['x_pre_cut'] = number(pre.RCYL, 0) / max(number(pre.RCYL1, .1), .1)
        f['x_pump_eff'] = lastliq / max(number(last.PL, 1), 1)
        f['x_cut_ratio'] = f['x_last_cut'] / max(f['x_pre_cut'], .005)
        for idx, r in group.iterrows():
            x = dict(f)
            future = d.iloc[origin + int(r.h)]
            future_pl = pump_average(future)
            x['x_future_pl_avg'] = future_pl
            x['x_avg_pl_ratio'] = np.clip(future_pl / max(number(f['x_origin_pl_avg'], 1), 1), .1, 10)
            x['x_pressure_gap'] = number(future.TY) - number(future.YY)
            x['x_pressure_gap_change'] = x['x_pressure_gap'] - (number(last.TY) - number(last.YY))
            x['x_pre_event_gain'] = np.log((lastoil + .15) / (max(number(f['x_pre_event_oil'], 0), 0) + .15))
            # Recovery of post-operation oil and liquid with a weak prior.
            days = max(number(last.SCTS, 0), 0)
            after = min(max(number(r.after_days, days), 0), days)
            before = max(days - after, 0)
            for c in ['RCYL', 'RCYL1']:
                cur = max(number(last[c], 0), 0)
                prev = max(number(pre[c], cur), 0)
                for shrink in [1, 3, 8]:
                    for decline in [.7, 1.]:
                        estimate = (cur * days - prev * decline * before + cur * shrink) / (after + shrink)
                        estimate = np.clip(estimate, .05, max(cur, prev, .1) * 12)
                        suffix = f'{c}_post_s{shrink}_d{int(decline*10)}'
                        x['x_' + suffix] = estimate
                        if c == 'RCYL':
                            x['x_' + suffix + '_pump'] = estimate * x['x_avg_pl_ratio'] ** .5
            # Fit a simple, bounded pump elasticity from this well's observed past.
            a = hist.iloc[-18:]
            oil = a.RCYL.to_numpy(float)
            pump = a.PL.to_numpy(float)
            valid = (oil > .1) & (pump > 1) & np.isfinite(oil) & np.isfinite(pump)
            if valid.sum() >= 6:
                lp, lq = np.log(pump[valid]), np.log(oil[valid])
                slope = np.sum((lp-lp.mean())*(lq-lq.mean())) / (np.sum((lp-lp.mean())**2)+1.)
                slope = np.clip(slope, 0, 1)
            else:
                slope = .5
            x['x_own_pump_slope'] = slope
            x['x_own_pump_anchor'] = lastoil * x['x_avg_pl_ratio'] ** slope
            extra[idx] = x
    return pd.concat([data, pd.DataFrame.from_dict(extra, orient='index').reindex(data.index)], axis=1)


def design(d, mode):
    original = d.drop(columns=[c for c in d if c.startswith('x_')])
    if mode in ['core', 'compact', 'full']:
        return features(original, mode)
    extra = d[[c for c in d if c.startswith('x_')]]
    if mode == 'physics':
        base = features(original, 'compact')
    elif mode == 'physics_core':
        base = features(original, 'core')
    elif mode == 'physics_geo':
        base = features(original, 'full')
    elif mode == 'small':
        keep = ['h', 'h_log', 'RCYL_lag0', 'RCYL_lag1', 'RCYL_premean3', 'RCYL_mean6',
                'RCYL1_lag0', 'RCYL1_lag1', 'HS_lag0', 'HS_lag1', 'PL_lag0',
                'future_PL', 'future_SCTS', 'change_YY', 'change_TY', 'frac_day',
                'after_days', 'after_fraction', 'event_now', 'months_since_event',
                'future_frac', 'future_workover', 'frac_multi', 'origin_month']
        base = original[keep]
    else:
        raise ValueError(mode)
    return pd.concat([base, extra], axis=1).astype(float).replace([np.inf, -np.inf], np.nan).fillna(-999)


def anchor(d, kind):
    if kind == 'absolute':
        return np.ones(len(d))
    if kind == 'mix':
        return np.maximum(d.x_RCYL_post_s3_d7_pump.to_numpy(float), 0) + .15
    if kind == 'pump':
        return baseline(d) * np.sqrt(d.x_avg_pl_ratio.fillna(1).to_numpy(float)) + .15
    return baseline(d, kind) + .15
