"""Render the original two-minute score 'Between Two Breaths'.
Requires CC0 VSCO-2 CE WAVs in work/sounds. See CREDITS for attribution.
The first movement follows the timed camera. The second returns to the first chord.
"""
import numpy as np
from pathlib import Path
import re, soundfile as sf, scipy.signal as dsp
from functools import lru_cache
S=32000
rng=np.random.default_rng(3671)
seconds=120
score=np.zeros((seconds*S,2),np.float32)
strings=np.zeros_like(score)
keys=np.zeros_like(score)
banks={i:{} for i in 'cvhpr'}
def midi(s,offset):
 return 12*(int(s[1:])+offset)+[0,2,4,5,7,9,11]['CDEFGAB'.index(s[0])]
for p in Path('work/sounds').glob('*.wav'):
 name=p.stem
 if name.startswith('KSHarp_'): kind,num='h',midi(name.split('_')[1],1)
 elif name.startswith('VlnEns_'):kind,num='v',midi(name.split('_')[2],2)
 elif name.startswith('susvib_'):kind,num='c',midi(name.split('_')[1],2)
 elif name.startswith('Player_'):kind,num='p',21+2*int(name.split('_')[-1])
 elif name.startswith('MOHorn_'):kind,num='r',midi(name.split('_')[2],2)
 else:continue
 banks[kind][num]=p
def eq(x,fr,ty='lowpass',ord=2):
 return dsp.sosfilt(dsp.butter(ord,fr,btype=ty,output='sos',fs=S),x,axis=0).astype('f')
@lru_cache(None)
def sample(kind,key):
 n=min(banks[kind],key=lambda n:abs(n-key))
 path=banks[kind][n]
 a,rate=sf.read(path,dtype='float32',always_2d=True)
 ratio=2**((key-n+(.053 if kind=='h' else 0))/12)
 idx=np.arange(min(len(a)*S/(rate*ratio),8.5*S))*rate/S*ratio
 x=np.stack([np.interp(idx,np.arange(len(a)),v) for v in a.T],axis=1)
 if x.shape[1]==1:x=np.repeat(x,2,axis=1)
 x=eq(x,[32,min(6900,{'c':2270,'v':3560,'h':7700,'p':5600,'r':1440}[kind])],'bandpass')
 rms=np.sqrt(np.mean(x[:2*S]**2))
 return x/(rms+.00001)
def play(kind,n,time,gain,hold=3.,attack=.01,pan=0,release=1.):
 x=sample(kind,n)
 if gain<=0:return
 start=round((time+rng.normal(0,.013))*S)
 x=x[:int((hold+release)*S)]
 t=np.arange(len(x))/S
 env=np.minimum(1,t/attack)
 env*=np.minimum(1,np.maximum(0,(len(x)/S-t)/release))
 env=env*env*(3-2*env)
 d=x*(env*gain*.06).reshape(-1,1)*np.sqrt([[1-pan,1+pan]])
 idx=(np.arange(len(d))+start)%len(score)
 (keys if kind in 'hp' else strings)[idx]+=d
def air(n,time,volume,duration=6):
 t=np.arange(round(duration*S))/S
 f0=440*2**((n-69)/12)
 env=(np.sin(np.pi*t/duration)**1.56)*volume*.061
 idx=(np.arange(len(t))+round(time*S))%len(score)
 for k in range(2):
  ph=t*2*np.pi*f0*(1+k*.0014)
  score[idx,k]+=env*(np.sin(ph)+.18*np.sin(2*ph+.4*np.sin(1.72*t))+.061*np.sin(ph*3.0007+k))
# Each row is a voiced chord: bass, fifth, upper three notes. The lower
# register is left open to make room for the underwater recordings.
A=[
 [38,45,52,57,66],[35,42,50,57,61],[31,38,47,57,62],[33,40,50,59,64],
 [35,42,50,57,66],[31,38,47,54,62],[38,45,52,59,66],[33,40,49,59,64],
 [35,42,50,57,62],[31,38,47,54,62],[28,35,47,54,62],[33,40,50,57,64],
 [31,38,47,54,62],[33,40,50,57,64],[38,45,50,57,66],[38,45,52,59,66]]
B=[
 [40,47,52,55,62],[31,38,47,54,62],[38,45,52,57,66],[35,42,50,57,61],
 [31,38,47,54,62],[33,40,49,57,64],[38,45,52,57,66],[38,45,54,59,66],
 [35,42,50,57,62],[33,40,50,57,64],[31,38,47,54,62],[30,37,45,54,62],
 [28,35,47,54,62],[31,38,47,54,62],[33,40,50,57,64],[33,40,49,59,64]]
lead=[
 [(1,69),(2.5,76),(3.5,74)],[(.25,69),(2,66)],[(.5,62),(1.5,69),(3,71)],[(.1,69),(2.5,64)],
 [(0,74),(2,78),(3.5,81)],[(.75,78),(2,74)],[(0,76),(1.5,74),(2.5,69),(3,71)],[(.5,73),(2,69)],
 [(0,66),(1.5,69),(2.75,62)],[(.5,59),(2.5,66)],[(.5,71),(2,78),(3.1,76)],[(.5,74),(2.25,69)],
 [(0,71),(1.75,74),(3,78)],[(0,76),(1.5,81),(3,85)],[(0,86),(1.5,81),(2.25,78)],[(0,76),(1.2,74)],
 [(1,71),(2.5,66)],[(.25,67),(3,62)],[(.4,69),(2.5,76)],[(0,73),(1.5,69),(3,66)],
 [(1,67),(3,71)],[(.5,73),(2,76)],[(.5,78),(1.5,76),(3,74)],[(.5,71),(2.5,69)],
 [(0,66),(1.5,62),(3,69)],[(.2,64),(2,69)],[(0,71),(2,74),(3,71)],[(0,69),(2.5,66)],
 [(0,64),(1.25,71),(2,66)],[(0,67),(2,62)],[(0,69),(2,64)],[(1,61),(3,64)]]
levels=[.41,.48,.52,.63,.84,.93,.95,.77,.65,.45,.30,.36,.58,.93,1.,.68,.47,.48,.55,.5,.62,.66,.63,.53,.49,.52,.43,.41,.51,.49,.43,.34]
bar=3.75
beat=bar/4
for i,chord in enumerate(A+B):
 base,fifth,middle,third,top=chord
 t0=i*bar
 level=levels[i]
 air(base,t0-1.32,level*.77,6.45)
 air(fifth+12,t0-.91,level*.144,6.1)
 play('c',base,t0-.49,.52*level,3.48,1.32,.2,1.66)
 play('c',middle,t0+.468,.182*level,2.95,1.54,-.13,1.31)
 play('v',third+12,t0-.71,.116*level,3.7,1.77,-.36,1.61)
 play('v',top+12,t0-.182,.072*level,3.91,2.26,.37,1.49)
 if i in (3,4,5,6,7,12,13,14,15,20,21,22):
    play('r',middle,t0-.345,.224*level,3.54,1.57,.15,1.39)
    play('v',top,t0-.35,.136*level,3.91,1.4,.32,1.37)
 play('p',base+12,t0,.218*level,3.32,.024,-.19,1.36)
 for j,(bt,n) in enumerate(lead[i]):
    amp=(.32 if i<16 else .23)*(.9 if j==0 else .67)*(1.0 if i not in (8,9,10,11) else .74)
    play('p',n,t0+beat*bt,amp,3.33,.019,-.1,1.87)
    if i%4==2 or j==0:
      play('h',n+12,t0+beat*bt+.048,amp*.28,2.48,.009,.41,1.7)
 if i in [4,5,6,7,8,9,12,13,14,20,21,22,26,27]:
    notes=[base+12,fifth+12,top,third+12,middle+12,top,third+12,top+12]
    for j,k in enumerate(notes):
       play('h',k,t0+j*beat/2,.098*(.41+level)*(.75 if j%2 else .93),2.02,.016,.31,1.35)
 else:
    play('h',fifth+12,t0+.63,.084,3.43,.008,.22,1.61)
    play('h',middle+12,t0+beat*2.08,.09,2.25,.014,.27,1.4)
for t0 in (14.9,29.7,52.84,81.3,112.43):
 notes=[50,57,62,66,69,74,76,81,86]
 for j,n in enumerate(notes):
   play('h',n,t0-.984+j*.113,.063+.006*j,2.23,.011,.53-j*.11,1.73)
air(26,50.2,.64,7.65)
def reverb(samples,tail=5.4):
 n=round(S*tail)
 t=np.arange(n)/S
 sounding=np.empty_like(samples)
 for channel in range(2):
    impulse=eq(rng.normal(size=n),4600,ord=1)
    impulse*=np.exp(-7*t/tail)*np.minimum(1,np.maximum(0.,(t-.036)*6.))
    impulse/=np.linalg.norm(impulse)
    for delay,amp in [(.073,.146),(.192,.173),(.317,.186),(.73,.105)]:
        impulse[int((delay+channel*.035)*S)]+=amp
    signal=samples[:,channel]*.79+samples[:,1-channel]*.21
    y=dsp.oaconvolve(signal,impulse)
    y[:len(y)-len(signal)]+=y[len(signal):]
    sounding[:,channel]=y[:len(signal)]
 return sounding
dry=eq(strings,3650)*.91+eq(keys,5100)*.84+score
wet=eq(reverb(strings*.86+keys*1.15+score*.28),[128,2930],'bandpass')
mix=eq(dry+wet*.87,29,'highpass')
mix*=.106/np.sqrt(np.mean(mix**2))
mix=.88*np.tanh(mix*1.17)
print('peak and rms',np.max(abs(mix)),np.mean(mix**2)**.5)
sf.write('work/score.wav',mix,S,subtype='PCM_24')
