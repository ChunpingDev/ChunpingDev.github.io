"""Continuous-time mean-reverting categorical forecast from a frozen label state."""
import time
import numpy as np
from .curve_cnn_v13 import fit_encoder,encode


def probabilities(bundle,x):
    z=encode(bundle,x);w=bundle['parameters']
    h=np.tanh(z@w['hidden.weight'].T+w['hidden.bias'])
    logits=h@w['prior.weight'].T+w['prior.bias']
    e=np.exp(logits-logits.max(axis=1,keepdims=True));pi=e/e.sum(axis=1,keepdims=True)
    r=np.logaddexp(0.,h@w['rate.weight'].T+w['rate.bias'])[:,0]
    age=np.maximum(0.,x.h_last_days.fillna(0).to_numpy(float))/30.
    stay=np.exp(-np.minimum(80.,r*age))
    p=(1-stay[:,None])*pi
    last=x.h_last.fillna(4).to_numpy(int)
    p[np.arange(len(p)),last]+=stay
    return p


def fit_mean_reversion(x,y,columns,seed=20261007,epochs=40):
    import torch
    from torch import nn
    torch.set_num_threads(4);torch.manual_seed(seed)
    allowed=[c for c in columns if c not in ['horizon','h_last_days','h_age'] and not(c.startswith('h_other') and c.endswith('_age'))]
    bundle=dict(kind='mean_reversion',columns=columns,encoder=fit_encoder(x,allowed),
                seed=seed,epochs=epochs,short_rate=float(np.mean(y<=3)))
    a=torch.from_numpy(encode(bundle,x))
    last=torch.from_numpy(x.h_last.fillna(4).to_numpy(int));known=x.h_last.notna().to_numpy()
    target=torch.from_numpy(np.minimum(y,4).astype('int64'))
    age=torch.from_numpy(np.maximum(0,x.h_last_days.fillna(0).to_numpy('float32'))/30.)
    onehot=nn.functional.one_hot(last,5).float()
    same=np.mean(np.minimum(y[known],4)==last.numpy()[known])
    average_age=float(np.mean(age.numpy()[known]))
    initial_rate=-np.log(max(.01,same))/max(.01,average_age)
    prior=np.bincount(target.numpy()[known],minlength=5)+1.
    class Network(nn.Module):
        def __init__(self):
            super().__init__();self.hidden=nn.Linear(a.shape[1],48);self.prior=nn.Linear(48,5);self.rate=nn.Linear(48,1)
            nn.init.zeros_(self.rate.weight);self.rate.bias.data.fill_(float(np.log(np.expm1(initial_rate))))
            self.prior.bias.data.copy_(torch.from_numpy(np.log(prior/prior.sum()).astype('float32')))
        def forward(self,aa,tt,ss):
            h=torch.tanh(self.hidden(aa));pi=self.prior(h).softmax(1)
            rate=nn.functional.softplus(self.rate(h))[:,0]
            stay=torch.exp(-(rate*tt).clamp(max=80))
            return (1-stay[:,None])*pi+stay[:,None]*ss
    model=Network();opt=torch.optim.AdamW(model.parameters(),lr=.003,weight_decay=.1)
    schedule=torch.optim.lr_scheduler.CosineAnnealingLR(opt,T_max=epochs,eta_min=.00002)
    sizes=x.groupby('group',observed=True).group.transform('size').to_numpy(float)
    weights=1/np.sqrt(sizes);weights/=weights.mean();weight=torch.from_numpy(weights.astype('float32'))
    indices=torch.from_numpy(np.flatnonzero(known));g=torch.Generator().manual_seed(seed);start=time.time()
    for epoch in range(epochs):
        model.train();order=indices[torch.randperm(len(indices),generator=g)];loss_sum=0.;n=0
        for ii in order.split(512):
            opt.zero_grad(set_to_none=True)
            p=model(a[ii],age[ii],onehot[ii])
            losses=-torch.log(p[torch.arange(len(ii)),target[ii]].clamp(min=1e-9))
            loss=(losses*weight[ii]).sum()/weight[ii].sum()
            loss.backward();nn.utils.clip_grad_norm_(model.parameters(),5.);opt.step()
            loss_sum+=float(loss.detach())*len(ii);n+=len(ii)
        schedule.step()
        if epoch==0 or (epoch+1)%10==0:
            print('MEAN-REVERSION EPOCH',epoch+1,'loss',round(loss_sum/n,5),'seconds',round(time.time()-start,1),flush=True)
    model.eval();bundle['parameters']={name:p.detach().cpu().numpy().copy() for name,p in model.state_dict().items()}
    with torch.no_grad():p1=model(a[:64],age[:64],onehot[:64]).numpy()
    p2=probabilities(bundle,x.iloc[:64]);err=float(np.max(abs(p1-p2)))
    if err>2e-5:raise ValueError('Mean-reversion deployment conversion mismatch')
    bundle['conversion_max_error']=err
    return bundle
