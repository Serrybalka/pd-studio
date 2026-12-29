"""Train a small conditional note generator from original stochastic exercises.
No recordings, third-party weights, or song transcriptions. Python / numpy / scikit-learn.
Run from the root of this repository with OPENBLAS_NUM_THREADS=1 python dev/train.py.
"""
import numpy as np, json
from sklearn.neural_network import MLPClassifier
rng=np.random.default_rng(55190)
n=86000
x=np.zeros((n,50),dtype=np.float32)
rows=np.arange(n)
def onehot(k,a):
    x[rows,a+k]=1
# Previous two scale tones, harmony, harmonic rhythm, phase, energy and style
p=rng.integers(0,14,n)
p2=np.clip(p+rng.integers(-4,5,n),0,13)
root=rng.integers(0,7,n)
step=rng.integers(0,16,n)
style=rng.integers(0,6,n)
energy=rng.random(n)
swing=rng.random(n)
gap=rng.random(n)
onehot(p,0); onehot(p2,14); onehot(root,28); onehot(step%4,35); onehot(style,39)
x[:,45]=energy; x[:,46]=swing; x[:,47]=gap; x[:,48]=np.sin(step*np.pi/8); x[:,49]=np.cos(step*np.pi/8)
strength=np.array([.76,.14,.53,.23])[step%4]
# Simulate a variety of styles with varying density and syncopation.
density=np.array([.88,1.10,1.02,.57,.79,1.04])[style]
chance=np.clip(density*(.38+.72*energy)*(.13+.63*strength+.26*gap+.38*swing*(step%4==3)),.01,.94)
tone=np.arange(14)[None,:]
interval=tone-p[:,None]
chord=(tone-root[:,None])%7
goal=6+energy*2+2*np.sin(step*np.pi/8)
dist=np.abs(interval)
a=-(dist/(2.35+energy[:,None]))**1.3-.064*(tone-goal[:,None])**2
a+=np.take([1.62,-.13,1.23,.08,1.45,-.08,.38],chord)*(.58+1.04*strength[:,None])
a+=.6*(np.sign(interval)==np.sign((p-p2)[:,None]))
a+=(.91*(style==2)[:,None]-.82)*(dist==0)
a+=.45*(dist==2)*((step%4==2)[:,None])
prob=np.exp(a)
prob/=prob.sum(axis=1,keepdims=True)
choice=(rng.random((n,1))>np.cumsum(prob,axis=1)).sum(axis=1)
notes=np.where(rng.random(n)<chance,choice,14)
net=MLPClassifier(hidden_layer_sizes=(48,32),activation='tanh',solver='adam',batch_size=512,
                  max_iter=150,random_state=28,learning_rate_init=.004,early_stopping=False,n_iter_no_change=9,tol=.0005)
net.fit(x,notes)
def layer(pair):
    w,b=pair
    return {'size':len(b),'w':np.round(w.T.ravel().astype(float),5).tolist(),'b':np.round(b.astype(float),5).tolist()}
out=list(map(layer,zip(net.coefs_,net.intercepts_)))
open('docs/weights.mjs','w').write('// Conditional note and rest probabilities. See dev/train.py\nexport default '+json.dumps(out,separators=(',',':'))+';\n')
print('exercises',n,'classes',net.classes_,'epochs',net.n_iter_,'cross-entropy',net.loss_,'params',sum(len(i['w'])+len(i['b']) for i in out))
