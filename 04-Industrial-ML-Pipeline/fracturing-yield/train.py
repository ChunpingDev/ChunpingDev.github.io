"""Retrain the locked recipe from original data without research caches."""
from pathlib import Path
import argparse,json,hashlib,sys,importlib.metadata
import joblib
from src.pipeline import dataset,new_model

def train_models(data_dir,model_dir=None):
    base=Path(__file__).resolve().parent
    model_dir=Path(model_dir) if model_dir else base/'models'
    model_dir.mkdir(parents=True,exist_ok=True)
    cfg=json.loads((base/'config.json').read_text(encoding='utf-8'))
    cache={};features={}
    for member in cfg.get('v6_recipe',{}).get('members',[])+cfg['members']:
        mode=member.get('data_mode','standard')
        if mode not in cache:cache[mode]=dataset(data_dir,mode,training=True)
        d=cache[mode]
        model=new_model(member).fit(d)
        joblib.dump(model,model_dir/(member['name']+'.joblib'),compress=3)
        features[member['name']]=getattr(model,'columns',None)
        print('Trained',member['name'],'wells',d.well.nunique(),'rows',len(d),flush=True)
    root=Path(data_dir)
    manifest={'python':sys.version,'packages':{p:importlib.metadata.version(p) for p in ['numpy','pandas','scipy','scikit-learn','catboost','joblib','torch','tabicl','huggingface-hub']},
        'data_sha256':{str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(root.rglob('*.csv'))},
        'feature_columns':features,'config_sha256':hashlib.sha256((base/'config.json').read_bytes()).hexdigest()}
    (model_dir/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False),encoding='utf-8')
    return model_dir

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--data_dir',required=True);p.add_argument('--model_dir')
    a=p.parse_args();train_models(a.data_dir,a.model_dir)
