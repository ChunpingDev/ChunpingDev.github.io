"""Fixed training recipes for V11; inference is in ensemble_v11.py."""
import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy.special import expit
from sklearn.preprocessing import StandardScaler,QuantileTransformer
from sklearn.decomposition import PCA
from sklearn.linear_model import LogisticRegression


def fit_run(tx,y,columns,reference,seed=20260923):
    from catboost import CatBoostClassifier
    xx=tx[columns].copy();xx['indicator']=xx.indicator.astype(str)
    sizes=tx.groupby('group',observed=True).group.transform('size').to_numpy(float)
    w=1/np.sqrt(sizes)
    rr=reference.copy();rr['date']=pd.to_datetime(rr.PROD_DATE,format='mixed')
    rr['class']=np.minimum(rr.OPTIMAL_LAG_DAYS,4);rr=rr.sort_values(['WELL_GROUP_NAME','PROD_INDICATOR','date'])
    g=rr.groupby(['WELL_GROUP_NAME','PROD_INDICATOR'])
    change=(g['class'].shift()!=rr['class'])|g.date.diff().dt.days.gt(7)
    rr['run']=change.cumsum();n=rr.groupby('run')['run'].transform('size')
    rw=pd.Series(1/np.sqrt(n.to_numpy(float)),index=rr.index).sort_index().to_numpy()
    w*=np.tile(rw,3);w/=w.mean()
    model=CatBoostClassifier(iterations=1300,depth=5,learning_rate=.04,l2_leaf_reg=60,
        loss_function='MultiClass',task_type='GPU',devices='0',gpu_ram_part=.55,
        thread_count=4,random_seed=seed,verbose=500,allow_writing_files=False)
    model.fit(xx,np.minimum(y,4),cat_features=['indicator'],sample_weight=w)
    return dict(model=model,columns=columns,kind='run_balanced',seed=seed,short_rate=float(np.mean(y<=3)))


def fit_personal(tx,y,columns,reference,cutoff):
    cols=[c for c in columns if not c.startswith(('h_','delta_','anchor_delta_')) and c not in ['indicator','horizon']]
    tx=tx.iloc[:len(reference)];y=y[:len(reference)]
    a=tx[cols].to_numpy(float);med=np.nanmedian(a,axis=0);med=np.nan_to_num(med)
    a=np.where(np.isfinite(a),a,med);scaler=StandardScaler();a=np.clip(scaler.fit_transform(a),-6,6)
    pca=PCA(n_components=min(16,a.shape[1]),whiten=True,random_state=20260923)
    a=pca.fit_transform(a);a=np.column_stack([np.ones(len(a)),np.clip(a,-5,5)])
    models={};personal={}
    for indicator,z in reference.groupby('PROD_INDICATOR'):
        ix=z.index.to_numpy()
        models[indicator]=LogisticRegression(C=.5,max_iter=500,fit_intercept=False).fit(a[ix],y[ix]>3)
    for key,z in reference.groupby(['WELL_GROUP_NAME','PROD_INDICATOR']):
        ix=z.index.to_numpy();model=models[key[1]];x=a[ix]
        target=(y[ix]>3).astype(float);offset=x@model.coef_[0]
        dates=pd.to_datetime(z.PROD_DATE,format='mixed');age=(pd.Timestamp(cutoff)-dates).dt.days.to_numpy()
        w=np.exp(-age/180);order=np.argsort(dates.to_numpy());transitions=np.sum(np.diff(target[order])!=0)
        w*=min(len(ix),12+3*transitions)/w.sum();penalty=np.full(x.shape[1],12.);penalty[0]=6.
        def objective(beta):
            logits=offset+x@beta
            loss=np.sum(w*(np.logaddexp(0,logits)-target*logits))+.5*np.sum(penalty*beta**2)
            gradient=x.T@(w*(expit(logits)-target))+penalty*beta
            return loss,gradient
        opt=minimize(objective,np.zeros(x.shape[1]),jac=True,method='L-BFGS-B',options={'maxiter':60})
        personal[key]=opt.x
    return dict(columns=cols,median=med,scaler=scaler,pca=pca,models=models,personal=personal,
                cutoff=cutoff,short_rate=float(np.mean(y<=3)))


def fit_neural(tx,y,columns,cutoff):
    import torch
    from torch import nn
    torch.set_num_threads(3)
    numeric=[c for c in columns if c!='indicator'];levels=sorted(tx.indicator.unique())
    a=tx[numeric].to_numpy('float32');median=np.nanmedian(a,axis=0);median=np.nan_to_num(median)
    missing=~np.isfinite(a);a=np.where(missing,median,a)
    transform=QuantileTransformer(n_quantiles=256,output_distribution='normal',subsample=30000,random_state=20260923)
    a=transform.fit_transform(a)
    a=np.column_stack([a,missing,tx.indicator.to_numpy()[:,None]==np.array(levels)]).astype('float32')
    sizes=tx.groupby('group',observed=True).group.transform('size').to_numpy(float);w=1/np.sqrt(sizes);w/=w.mean()
    xx=torch.from_numpy(a);yy=torch.tensor(np.minimum(y,4),dtype=torch.long);ww=torch.tensor(w,dtype=torch.float32)
    states=[]
    for seed in [20260923,20260924]:
        torch.manual_seed(seed);rng=np.random.default_rng(seed)
        model=nn.Sequential(nn.Linear(a.shape[1],128),nn.GELU(),nn.LayerNorm(128),nn.Dropout(.2),
            nn.Linear(128,64),nn.GELU(),nn.LayerNorm(64),nn.Dropout(.15),nn.Linear(64,5))
        optimizer=torch.optim.AdamW(model.parameters(),lr=.001,weight_decay=.02)
        scheduler=torch.optim.lr_scheduler.CosineAnnealingLR(optimizer,T_max=25,eta_min=.0001)
        for epoch in range(25):
            model.train();total=0.
            for ix in np.array_split(rng.permutation(len(y)),int(np.ceil(len(y)/512))):
                optimizer.zero_grad();logits=model(xx[ix]);loss=(nn.functional.cross_entropy(logits,yy[ix],reduction='none')*ww[ix]).mean()
                loss.backward();torch.nn.utils.clip_grad_norm_(model.parameters(),5);optimizer.step();total+=float(loss.detach())*len(ix)
            scheduler.step()
            if epoch%5==4:print('neural',seed,'epoch',epoch+1,'loss',round(total/len(y),4),flush=True)
        states.append({k:v.detach().numpy() for k,v in model.state_dict().items()})
    return dict(states=states,columns=columns,numeric=numeric,levels=levels,median=median,transform=transform,
        input_dim=a.shape[1],seeds=[20260923,20260924],epochs=25,cutoff=cutoff,short_rate=float(np.mean(y<=3)))
