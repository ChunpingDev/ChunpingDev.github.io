"""Offline smoothing using only probabilities from the supplied observation batch.

No prediction is fed back as a training label. Transition counts use only the
training partition. Future *measurements* within the provided batch are available
at competition inference; validation is limited to its own observation batch.
"""
import numpy as np
import pandas as pd
from scipy.special import logsumexp


def transition_model(reference):
    ref = reference.copy()
    ref['date'] = pd.to_datetime(ref.PROD_DATE, format='mixed')
    counts = np.ones((5, 5))
    for _, z in ref.groupby(['WELL_GROUP_NAME', 'PROD_INDICATOR']):
        z = z.sort_values('date')
        y = np.minimum(z.OPTIMAL_LAG_DAYS.to_numpy(int), 4)
        consecutive = z.date.diff().dt.days.to_numpy()[1:] == 1
        np.add.at(counts, (y[:-1][consecutive], y[1:][consecutive]), 1)
    transition = counts/counts.sum(axis=1, keepdims=True)
    counts0 = np.bincount(np.minimum(ref.OPTIMAL_LAG_DAYS.to_numpy(int), 4), minlength=5)+1
    return transition, counts0/counts0.sum()


def smooth(requests, probabilities, mode='kernel', strength=3., transition=None, prior=None):
    req = requests.reset_index(drop=True).copy()
    req['date'] = pd.to_datetime(req.PROD_DATE, format='mixed')
    p = np.asarray(probabilities)
    out = p.copy()
    for _, z in req.groupby(['WELL_GROUP_NAME', 'PROD_INDICATOR']):
        inds = z.sort_values('date').index.to_numpy()
        days = req.loc[inds, 'date'].to_numpy('datetime64[D]').astype(int)
        if mode == 'kernel':
            distance = abs(days[:, None]-days[None, :])
            weights = np.exp(-.5*(distance/strength)**2)
            out[inds] = weights@p[inds]/weights.sum(axis=1)[:, None]
        elif mode == 'hmm':
            emission = np.log(np.clip(p[inds], 1e-8, 1)) * strength
            if prior is not None:
                emission -= np.log(prior)[None, :]*strength
            initial = np.ones(5)/5 if prior is None else prior
            forward = np.zeros_like(emission)
            backward = np.zeros_like(emission)
            forward[0] = np.log(initial)+emission[0]
            forward[0] -= logsumexp(forward[0])
            transitions = [np.log(np.clip(np.linalg.matrix_power(transition, max(1, int(gap))), 1e-15, 1))
                           for gap in np.diff(days)]
            for j in range(1, len(inds)):
                forward[j] = emission[j]+logsumexp(forward[j-1, :, None]+transitions[j-1], axis=0)
                forward[j] -= logsumexp(forward[j])
            for j in range(len(inds)-2, -1, -1):
                backward[j] = logsumexp(transitions[j]+emission[j+1, None, :]+backward[j+1, None, :], axis=1)
                backward[j] -= logsumexp(backward[j])
            logp = forward+backward
            out[inds] = np.exp(logp-logsumexp(logp, axis=1, keepdims=True))
        else:
            raise ValueError(mode)
    return out
