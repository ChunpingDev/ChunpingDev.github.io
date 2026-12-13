"""Public entry point: python predict.py --data_dir DATA --output result.zip."""
from pathlib import Path
import argparse,json,zipfile
import joblib
import numpy as np
from src.pipeline import dataset
from src.mechanism import adjust
from src.event_context import enrich_context

def write_result(d,prediction,output):
    table=d[['well','NY']].rename(columns={'well':'WELL_ID'}).copy()
    table['RCYL']=np.maximum(prediction,0)
    assert len(table)==120 and table.WELL_ID.nunique()==10
    assert not table[['WELL_ID','NY']].duplicated().any()
    assert table.groupby('WELL_ID').size().eq(12).all()
    assert np.isfinite(table.RCYL).all()
    output=Path(output)
    if output.suffix.lower()=='.zip':
        output.parent.mkdir(parents=True,exist_ok=True)
        with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as z:
            for w,g in table.groupby('WELL_ID',sort=True):
                info=zipfile.ZipInfo(w+'.csv',date_time=(2026,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED
                z.writestr(info,g.to_csv(index=False,float_format='%.6f',lineterminator='\n').encode('utf-8'))
    else:
        output.mkdir(parents=True,exist_ok=True)
        for w,g in table.groupby('WELL_ID',sort=True):g.to_csv(output/(w+'.csv'),index=False,float_format='%.6f',lineterminator='\n')
    return table

def infer(data_dir,model_dir=None):
    base=Path(__file__).resolve().parent
    cfg=json.loads((base/'config.json').read_text(encoding='utf-8'))
    model_dir=Path(model_dir) if model_dir else base/'models'
    if cfg.get('v6_recipe'):
        before=cfg.get('blend_before_physics',False)
        reference,base_prediction,parts=infer_recipe(data_dir,model_dir,cfg['v6_recipe'],apply_post=not before,return_parts=True)
        physics=dataset(data_dir,'physics',training=False) if before else None
        original=adjust(physics,base_prediction,cfg['v6_recipe']['postprocess']) if before else base_prediction
        context=enrich_context(reference,data_dir)
        context['_v6_prediction']=original
        pred=cfg['v6_weight']*base_prediction
        for mem in cfg['members']:
            model=joblib.load(model_dir/(mem['name']+'.joblib'))
            prediction=model.predict(context)
            if cfg.get('replace_components'):prediction-=parts[mem['replace']]
            pred+=mem['weight']*prediction
        if before:pred=adjust(physics,pred,cfg['v6_recipe']['postprocess'])
        if not cfg.get('replace_components'):assert abs(cfg['v6_weight']+sum(m['weight'] for m in cfg['members'])-1)<1e-9
        cap=cfg.get('relative_cap',.2)
        pred=np.maximum(np.clip(pred+.15,(original+.15)*(1-cap),(original+.15)*(1+cap))-.15,0)
        return reference,pred
    return infer_recipe(data_dir,model_dir,cfg)

def infer_recipe(data_dir,model_dir,cfg,apply_post=True,return_parts=False):
    cache={};reference=None;preds=[];weights=[];parts={}
    for member in cfg['members']:
        mode=member.get('data_mode','standard')
        if mode not in cache:cache[mode]=dataset(data_dir,mode,training=False)
        d=cache[mode]
        if reference is None:reference=d
        else:assert reference[['well','NY']].equals(d[['well','NY']])
        model=joblib.load(model_dir/(member['name']+'.joblib'))
        p=model.predict(d);preds.append(p);parts[member['name']]=p;weights.append(member['weight'])
    assert abs(sum(weights)-1)<1e-9
    prediction=np.asarray(weights)@np.asarray(preds)
    if apply_post and cfg.get('postprocess'):
        mode='refined' if cfg['postprocess'].get('note_fraction') else 'physics'
        physics=cache.get('refined',cache.get(mode))
        if physics is None:physics=dataset(data_dir,mode,training=False)
        assert reference[['well','NY']].equals(physics[['well','NY']])
        prediction=adjust(physics,prediction,cfg['postprocess'])
    return (reference,prediction,parts) if return_parts else (reference,prediction)

def main():
    p=argparse.ArgumentParser();p.add_argument('--data_dir',required=True);p.add_argument('--output',required=True)
    p.add_argument('--model_dir');p.add_argument('--retrain',action='store_true');a=p.parse_args()
    if a.retrain:
        from train import train_models
        train_models(a.data_dir,a.model_dir)
    d,pred=infer(a.data_dir,a.model_dir);t=write_result(d,pred,a.output)
    print('Saved',len(t),'rows to',Path(a.output).resolve())
if __name__=='__main__':main()
