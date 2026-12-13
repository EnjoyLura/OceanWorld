import numpy as np, scipy.signal as dsp,soundfile as sf
from pathlib import Path
rng=np.random.default_rng(57813)
S=32000
length=32
T=S*length
t=np.arange(T)/S
def noise(lo,hi,n=T):
 x=dsp.sosfilt(dsp.butter(2,[lo,hi],btype='bandpass',fs=S,output='sos'),rng.normal(size=n))
 return x/max(.0001,x.std())
def shape(x):
 x[:300]*=np.linspace(0,1,300)[:,None]
 x[-300:]*=np.linspace(1,0,300)[:,None]
 return x
below=np.zeros((T,2))
above=below.copy()
for j in range(2):
 floor=noise(28,125)
 breath=noise(94,282)
 air=noise(320,940)
 swells=np.sin(t*2*np.pi/length*5+j*.26)
 swell2=np.sin(t*2*np.pi/length*11-.31*j+2)
 intensity=.93+.19*swells+.1*swell2
 below[:,j]=(.57*floor+.36*breath+.154*air+.038*noise(1130,2780))*intensity
 wav=swells*.31+swell2*.14+noise(.2,1.1)*.069
 above[:,j]=(.22*noise(35,170)+.48*noise(106,714))*(.88+wav*.57)
 above[:,j]+=noise(400,4361)*.235*(.98+wav)+noise(1450,8280)*.113*(1.+wav*1.39)
 for _ in range(295):
    duration=rng.uniform(.09,.91)
    tau=np.arange(int(duration*S))/S
    offset=int(rng.uniform(0,T))
    v=rng.uniform(.017,.26)
    wave=noise(510,6600,len(tau))*v*(np.sin(tau*np.pi/duration)**1.5)
    above[(np.arange(len(tau))+offset)%T,j]+=wave
for i in range(291):
 duration=rng.uniform(.05,.312)
 tau=np.arange(int(duration*S))/S
 offset=int((rng.integers(0,8)*4+rng.normal(0,.67))*S)
 f=rng.uniform(340,1490)
 amplitude=rng.uniform(.031,.38)
 phase=2*np.pi*f*tau*(1.+.123*tau/duration)
 burst=(np.sin(phase)+.27*np.cos(phase*2.012))*amplitude*np.exp(-tau*5/duration)*np.minimum(tau*390,1.)
 pan=rng.uniform(.1,.9)
 for j in range(2):
    below[(np.arange(len(tau))+offset)%T,j]+=burst*(pan if j else 1-pan)*2.
    below[(np.arange(len(tau))+offset+int(.0763*S))%T,1-j]+=burst*.28
def save(name,a):
 a=shape(a/np.std(a))
 sf.write('work/'+name+'.wav',np.tanh(a*.124)*.92,S)
save('depth',below);save('surface',above)
n=S*2
t=np.arange(n)/S
a=np.zeros((n,2))
for j in range(2):
 a[:,j]=noise(52,970,n)*np.exp(-t*4.15)*.72+noise(690,6500,n)*np.exp(-t*3.)*.41+noise(24,153,n)*.23*np.exp(-t*4.4)
 for i in range(672):
    f=rng.uniform(680,3800)
    k=int(min(1.9,rng.exponential(.28))*S)
    v=np.arange(S//19)/S
    a[k:k+len(v),j]+=np.exp(-v*118.)*np.sin(v*f*2*np.pi*(1+v*1.7))*rng.uniform(.04,.32)*np.exp(-k/S*2.4)
save('splash',a)
