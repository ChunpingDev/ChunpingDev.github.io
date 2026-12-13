"""Conditional convolution over complete causal lag-response profiles.

PyTorch is training-only. The frozen model deploys with NumPy/SciPy.
"""
import time,warnings
import numpy as np
import pandas as pd
from .alignment_v12 import CURVE_PREFIXES


def curve_tensor(requests,current,reference,reference_curves,cutoffs):
    req=requests.reset_index(drop=True);ref=reference.reset_index(drop=True)
    dates=pd.to_datetime(req.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    rd=pd.to_datetime(ref.PROD_DATE,format='mixed').to_numpy('datetime64[D]')
    cut=np.broadcast_to(np.asarray(cutoffs,dtype='datetime64[D]'),(len(req),))
    if np.any(cut>=dates):raise ValueError('CNN label history must precede request')
    labels=ref.OPTIMAL_LAG_DAYS.to_numpy(int)
    anchor=np.full(len(req),-1,int);lag=np.zeros(len(req),int)
    histogram=np.zeros((len(req),46),np.float32)
    mapping={k:z.index.to_numpy() for k,z in ref.groupby(['WELL_GROUP_NAME','PROD_INDICATOR'])}
    for key,z in req.groupby(['WELL_GROUP_NAME','PROD_INDICATOR']):
        ii=mapping.get(key,np.array([],int));ii=ii[np.argsort(rd[ii],kind='stable')]
        target=z.index.to_numpy();pp=np.searchsorted(rd[ii],cut[target],side='right')-1
        ok=pp>=0;rows,p=target[ok],pp[ok]
        if not len(p):continue
        anchor[rows]=ii[p];lag[rows]=labels[ii[p]]
        cs=np.vstack([np.zeros((1,46)),np.cumsum(np.eye(46)[labels[ii]],axis=0)])
        h=cs[p+1]-cs[np.maximum(0,p+1-30)]
        histogram[rows]=h/np.maximum(1,h.sum(axis=1,keepdims=True))
    nc=len(CURVE_PREFIXES)
    now=np.nan_to_num(current.to_numpy('float32')).reshape(len(req),nc,46)
    old=np.nan_to_num(reference_curves.to_numpy('float32')[np.maximum(anchor,0)]).reshape(len(req),nc,46)
    old[anchor<0]=0.
    last=np.zeros((len(req),46),np.float32)
    rows=np.flatnonzero(anchor>=0);last[rows,lag[rows]]=1.
    return np.concatenate([now,abs(now),old,abs(old),now-old,
                           histogram[:,None,:],last[:,None,:]],axis=1).astype('float32')


def fit_encoder(x,columns):
    numeric=[c for c in columns if c not in ['indicator','previous_state']]
    a=x[numeric].to_numpy('float32')
    with warnings.catch_warnings():
        warnings.simplefilter('ignore',RuntimeWarning)
        center=np.nanmedian(a,axis=0)
        q=np.nanpercentile(a,[25,75],axis=0)
    center=np.nan_to_num(center,nan=0.).astype('float32')
    scale=np.nan_to_num(q[1]-q[0],nan=1.).astype('float32')
    scale=np.where(scale>1e-6,scale,1.)
    levels={c:sorted(x[c].astype(str).unique()) for c in ['indicator','previous_state']}
    return dict(numeric=numeric,center=center,scale=scale,levels=levels)


def encode(bundle,x):
    enc=bundle['encoder'];a=x[enc['numeric']].to_numpy('float32')
    z=np.clip(np.nan_to_num((a-enc['center'])/enc['scale'],nan=0.,posinf=8.,neginf=-8.),-8.,8.)
    out=[z,np.isnan(a).astype('float32')]
    for c,levels in enc['levels'].items():
        v=x[c].astype(str).to_numpy()
        out.append(np.column_stack([v==level for level in levels]).astype('float32'))
    return np.concatenate(out,axis=1).astype('float32')


def _conv(x,weight,bias,padding):
    k=weight.shape[2]
    padded=np.pad(x,((0,0),(0,0),(padding,padding)))
    windows=np.lib.stride_tricks.sliding_window_view(padded,k,axis=2)
    n,c,l,_=windows.shape
    flat=windows.transpose(0,2,1,3).reshape(n*l,c*k)
    z=flat@weight.reshape(weight.shape[0],-1).T+bias
    return z.reshape(n,l,weight.shape[0]).transpose(0,2,1)


def probabilities(bundle,x,sequence,batch_size=256):
    from threadpoolctl import threadpool_limits
    w=bundle['parameters'];tab=encode(bundle,x);out=[]
    with threadpool_limits(limits=4):
        for start in range(0,len(x),batch_size):
            s=sequence[start:start+batch_size]
            a=tab[start:start+batch_size]
            z=np.maximum(_conv(s,w['conv1.weight'],w['conv1.bias'],3),0.)
            z=np.maximum(_conv(z,w['conv2.weight'],w['conv2.bias'],2),0.)
            pooled=np.concatenate([z[:,:,:4].reshape(len(z),-1),z[:,:,4:].mean(axis=2),z[:,:,4:].max(axis=2)],axis=1)
            t=np.maximum(a@w['tab.weight'].T+w['tab.bias'],0.)
            h=np.maximum(np.concatenate([pooled,t],axis=1)@w['head.weight'].T+w['head.bias'],0.)
            logits=h@w['out.weight'].T+w['out.bias']
            exp=np.exp(logits-logits.max(axis=1,keepdims=True))
            out.append(exp/exp.sum(axis=1,keepdims=True))
    return np.concatenate(out).astype(float)


def fit_cnn(x,y,columns,sequence,seed=20261007,epochs=20):
    import torch
    from torch import nn
    torch.set_num_threads(4);torch.manual_seed(seed)
    bundle=dict(kind='curve_cnn',columns=columns,encoder=fit_encoder(x,columns),
                seed=seed,epochs=epochs,short_rate=float(np.mean(y<=3)))
    tx=torch.from_numpy(encode(bundle,x));ts=torch.from_numpy(sequence)
    target=torch.from_numpy(np.minimum(y,4).astype('int64'))
    sizes=x.groupby('group',observed=True).group.transform('size').to_numpy(float)
    weight=1/np.sqrt(sizes);weight/=weight.mean();tw=torch.from_numpy(weight.astype('float32'))
    class Network(nn.Module):
        def __init__(self):
            super().__init__()
            self.conv1=nn.Conv1d(sequence.shape[1],16,7,padding=3)
            self.conv2=nn.Conv1d(16,24,5,padding=2)
            self.tab=nn.Linear(tx.shape[1],64)
            self.head=nn.Linear(24*6+64,96)
            self.out=nn.Linear(96,5)
            self.dropout=nn.Dropout(.1)
        def forward(self,s,a):
            z=torch.relu(self.conv2(torch.relu(self.conv1(s))))
            pooled=torch.cat([z[:,:,:4].flatten(1),z[:,:,4:].mean(2),z[:,:,4:].amax(2)],dim=1)
            t=torch.relu(self.tab(a))
            h=torch.relu(self.head(torch.cat([pooled,t],dim=1)))
            return self.out(self.dropout(h))
    model=Network();opt=torch.optim.AdamW(model.parameters(),lr=.001,weight_decay=.02)
    schedule=torch.optim.lr_scheduler.CosineAnnealingLR(opt,T_max=epochs,eta_min=.00001)
    batch_size=512;start=time.time();generator=torch.Generator().manual_seed(seed)
    for epoch in range(epochs):
        model.train();order=torch.randperm(len(y),generator=generator);total=0.;denom=0.
        for ii in order.split(batch_size):
            opt.zero_grad(set_to_none=True)
            logits=model(ts[ii],tx[ii])
            losses=nn.functional.cross_entropy(logits,target[ii],reduction='none')
            loss=(losses*tw[ii]).sum()/tw[ii].sum()
            loss.backward();nn.utils.clip_grad_norm_(model.parameters(),5.);opt.step()
            total+=float(loss.detach())*len(ii);denom+=len(ii)
        schedule.step()
        if epoch==0 or (epoch+1)%5==0:
            print('CNN EPOCH',epoch+1,'loss',round(total/denom,5),'seconds',round(time.time()-start,1),flush=True)
    model.eval()
    bundle['parameters']={name:p.detach().cpu().numpy().copy() for name,p in model.state_dict().items()}
    with torch.no_grad():p1=model(ts[:64],tx[:64]).softmax(1).numpy()
    p2=probabilities(bundle,x.iloc[:64],sequence[:64])
    error=float(np.max(abs(p1-p2)))
    if error>2e-5:raise ValueError('NumPy CNN conversion mismatch: '+str(error))
    bundle['conversion_max_error']=error
    print('CNN NUMPY CONVERSION',error,flush=True)
    return bundle
