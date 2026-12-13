"""Official competition score, with explicit per-segment accounting."""
import numpy as np


def score(y, prediction):
    y = np.asarray(y, dtype=float)
    p = np.asarray(prediction, dtype=float)
    if len(y) != len(p) or not len(y) or not np.isfinite(y).all() or not np.isfinite(p).all():
        raise ValueError('Invalid metric input')
    short = y <= 3
    acc = float(np.mean(short == (p <= 3)))
    ms = float(np.mean(np.abs(y[short] - p[short]))) if short.any() else None
    ml = float(np.mean(np.abs(y[~short] - p[~short]))) if (~short).any() else None
    # Empty segments are undefined in the rules: return None, never invent a score.
    ss = max(0., 30. - 9. * ms) if ms is not None else None
    sl = max(0., 10. - .2 * ml) if ml is not None else None
    return dict(n=len(y), short_rate=float(short.mean()), accuracy=acc,
                short_mae=ms, long_mae=ml, segment_score=60.*acc,
                short_score=ss, long_score=sl,
                score=60.*acc+ss+sl if ss is not None and sl is not None else None)


def decision(prob, short_rate, short_weight=9., segment_weight=60.):
    """Minimum expected piecewise score loss over all legal integer actions."""
    values = np.arange(46)
    weights = np.where(values <= 3, short_weight / short_rate, .2 / (1.-short_rate))
    loss = weights[:, None] * np.abs(values[:, None] - values[None, :])
    loss += segment_weight * ((values[:, None] <= 3) != (values[None, :] <= 3))
    return np.argmin(prob @ loss, axis=1).astype('int64')
