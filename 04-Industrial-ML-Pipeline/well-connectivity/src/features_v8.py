"""Apply well purposes consistently to raw dynamics and response profiles."""
from pathlib import Path
import pandas as pd
from .features import load_raw,build_features
from .features_v2 import build_extra
from .transfer_v7 import input_features


def filter_roles(data_dir,raw):
    roles=pd.read_csv(Path(data_dir)/'train/well_group_info.csv')
    roles=roles[['WELL_GROUP_NAME','WELL_NAME','WELL_PURPOSE']].drop_duplicates()
    inj,prod=[f.merge(roles,on=['WELL_GROUP_NAME','WELL_NAME'],how='left') for f in raw]
    inj=inj[inj.WELL_PURPOSE.eq('\u6ce8\u6c7d\u4e95')|inj.WELL_PURPOSE.isna()]
    prod=prod[prod.WELL_PURPOSE.eq('\u751f\u4ea7\u4e95')|prod.WELL_PURPOSE.isna()]
    return inj,prod


def corrected_inputs(data_dir,requests,history_columns,verbose=False,raw=None):
    source=load_raw(data_dir) if raw is None else raw
    rows=filter_roles(data_dir,source)
    a=build_features(data_dir,requests,verbose=verbose,raw=rows)
    b=build_extra(data_dir,requests,verbose=verbose,raw=rows)
    return input_features(pd.concat([a,b],axis=1),history_columns)
