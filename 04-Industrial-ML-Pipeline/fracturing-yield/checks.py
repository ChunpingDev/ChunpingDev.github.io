"""Meaningful checks for the official metric, input masking and output schema."""
import argparse
from pathlib import Path
import tempfile
import zipfile
import numpy as np
import pandas as pd
from src.core import load_data, static_features, event_rows, features, metric
from src.physical import enrich
from src.refined import enrich_refined
from src.model import ResponseModel
from src.adaptive import compact_matrix
from src.mechanism import adjust


def check_metric():
    h=np.arange(1,13); g=['w']*12
    assert metric(np.zeros(12),np.zeros(12),h,g)[0] == 100
    a=metric(np.zeros(12),np.ones(12),h,g)[0]
    expected=100*(1-(1-2**-12)/(1+1e-6))
    assert abs(a-expected)<1e-10
    y=np.ones(12);p=y.copy();p[0]=3
    assert abs(metric(y,p,h,g)[0] - 100*(1-.5*2/(4+1e-6)))<1e-10
    assert abs(metric(np.tile(y,2),np.r_[p,y],np.tile(h,2),['a']*12+['b']*12)[0]
               - (metric(y,p,h,g)[0]+100)/2)<1e-10


def check_mask(data_dir):
    wells,op,la=load_data(data_dir)
    hidden=['BX','LY','RCYL1','RCYL','HS','CMD','CCJHWND','CCJND','CCBHJND',
            'CCYND','SXDL','XXDL','YCYL1','YCYL','HSYCYL','NCYL','LJCYL']
    # A real training well: deleting or corrupting hidden future measurements
    # must leave all prediction features exactly unchanged.
    for wid,(split,d) in wells.items():
        if split!='train':continue
        origin=35
        geo=static_features(wid,op,la)
        before=features(pd.DataFrame(event_rows(wid,d,origin,op,geo)), 'full')
        masked=d.copy();masked.loc[origin+1:,hidden]=np.nan
        after=features(pd.DataFrame(event_rows(wid,masked,origin,op,geo)), 'full')
        pd.testing.assert_frame_equal(before,after)
        corrupted=d.copy();corrupted[hidden]=corrupted[hidden].astype(float)
        corrupted.loc[origin+1:,hidden]=1234567.
        pd.testing.assert_frame_equal(before,features(pd.DataFrame(event_rows(wid,corrupted,origin,op,geo)), 'full'))
        return
    raise ValueError('No training data available for masking check')


def check_zip(data_dir, path):
    wells,_,_=load_data(data_dir)
    tests={w:d for w,(s,d) in wells.items() if s=='test'}
    with zipfile.ZipFile(path) as z:
        assert sorted(z.namelist())==sorted(w+'.csv' for w in tests)
        for w,d in tests.items():
            p=pd.read_csv(z.open(w+'.csv'))
            assert p.columns.tolist()==['WELL_ID','NY','RCYL']
            assert len(p)==12 and not p[['WELL_ID','NY']].duplicated().any()
            assert p.WELL_ID.eq(w).all()
            assert p.NY.tolist()==d.loc[d.RCYL.isna(),'date'].dt.strftime('%Y/%m/%d').tolist()
            assert np.isfinite(p.RCYL).all() and p.RCYL.ge(0).all()
    return len(tests)*12


def check_auxiliary_targets():
    from src.core import HISTORY
    row={c+'_lag0':1. for c in HISTORY}
    row.update(h=1,well='w',event_id='w_0',sample_type='event',y=3.,primary=True,NY='2020/01/01',origin=0)
    d=pd.DataFrame([row]);expected=features(d,'full')
    poisoned=d.assign(y_liquid=12345.,y_cut=.987,arbitrary_future_label=42.)
    pd.testing.assert_frame_equal(expected,features(poisoned,'full'))


def check_enriched_mask(data_dir):
    import shutil
    root=Path(data_dir)
    if not (root/'test_data').exists():root=root/'data'
    wells,op,la=load_data(root)
    hidden=['BX','LY','RCYL1','RCYL','HS','CMD','CCJHWND','CCJND','CCBHJND',
            'CCYND','SXDL','XXDL','YCYL1','YCYL','HSYCYL','NCYL','LJCYL']
    wid=next(w for w,(s,d) in wells.items() if s=='train')
    d=wells[wid][1];origin=35;geo=static_features(wid,op,la)
    with tempfile.TemporaryDirectory() as tmp:
        tmp=Path(tmp);(tmp/'train_data').mkdir();(tmp/'test_data').mkdir()
        for name in ['层位.csv','压裂操作方案.csv']:shutil.copy2(root/name,tmp/name)
        def matrix(frame):
            frame.drop(columns='date').to_csv(tmp/'train_data'/(wid+'.csv'),index=False,encoding='utf-8')
            rows=pd.DataFrame(event_rows(wid,frame,origin,op,geo));rows['primary']=True
            enriched=enrich_refined(enrich(rows,tmp),tmp)
            tree=ResponseModel(dict(features='physics_core')).matrix(enriched)
            foundation=compact_matrix(enriched,memory=False,geology=True).add_prefix('foundation_')
            return pd.concat([tree,foundation],axis=1)
        expected=matrix(d)
        masked=d.copy();masked[hidden]=masked[hidden].astype(float);masked.loc[origin+1:,hidden]=np.nan
        pd.testing.assert_frame_equal(expected,matrix(masked))
        masked.loc[origin+1:,hidden]=1234567.
        pd.testing.assert_frame_equal(expected,matrix(masked))


def check_formula_invariants():
    d=pd.DataFrame({'event_id':['w']*12,'h':range(1,13),'future_active':[1]*12,
        'x_avg_pl_ratio':[1.]*12,'after_fraction':[1.]*12,
        'RCYL_lag0':[5.]*12,'x_pre_event_oil':[5.]*12})
    p=np.full(12,5.)
    np.testing.assert_allclose(adjust(d,p,{'balance_strength':.35,'noise':.3}),p)
    d['after_fraction']=0.;d['RCYL_lag0']=100.
    np.testing.assert_allclose(adjust(d,p,{'balance_strength':.35,'noise':.3}),p)


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--data_dir',required=True);p.add_argument('--result')
    args=p.parse_args();check_metric();check_mask(args.data_dir);check_auxiliary_targets();check_enriched_mask(args.data_dir);check_formula_invariants()
    if args.result:print('Validated output rows:',check_zip(args.data_dir,args.result))
    print('Metric, auxiliary-target exclusion, raw/enriched future-target masking passed.')
