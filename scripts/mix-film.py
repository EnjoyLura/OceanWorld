"""Render the marine soundscape and optionally the 32 s surface reel.
If source WAV renders are available in work/ they are preferred.
"""
from pathlib import Path
import sys, json, subprocess
import numpy as np
import soundfile as sf
from scipy import signal

R=48000
N=60*R
t=np.arange(N)/R
rng=np.random.default_rng(7217)
Path('work').mkdir(exist_ok=True)
def source(k,offset=0):
    path=Path('work/'+('score' if k=='tide' else k)+'.wav')
    if not path.exists():
        path=Path('assets/'+k+'.mp3')
    src,r=sf.read(path,dtype='float32',always_2d=True)
    x=signal.resample_poly(src[round(offset*r):round((offset+60)*r)],R,r,axis=0)
    return np.repeat(x,2,axis=1) if x.shape[1]==1 else x
def fade(begin,end):
    u=np.clip((t-begin)/(end-begin),0,1)
    return u*u*(3.-2.*u)
def bed(a):
    return a[np.arange(N)%len(a)]
def noise(low,high,count):
    b=signal.butter(3,[low,high],fs=R,output='sos',btype='bandpass')
    x=signal.sosfilt(b,rng.normal(size=(count,2)),axis=0)
    return x/x.std()
breakpoint=53.647
rush=fade(49.7,53.7)*fade(54.1,53.68)
deep=fade(24.,36.)*fade(50.,40.)
above=fade(breakpoint-.018,breakpoint+.38)
music=source('tide')[:N]
mix=music*(fade(.01,.51)*fade(59.97,56.84)*(.96+.14*deep))[:,None]
mix+=bed(source('depth'))*((.186+.11*deep+.19*rush)*(1.-above))[:,None]
mix+=bed(source('surface'))*(.45*above)[:,None]
calls=source('whale')
def add(a,at,vol,pan=0):
    start=int(R*at)
    part=a[:N-start]
    mix[start:start+len(part)]+=part*np.sqrt([[1-pan,1+pan]])*vol
add(calls,1.78,.37,-.24)
add(calls[:int(13.5*R)]*np.clip((13.5-np.arange(int(13.5*R))/R)*.5,0,1)[:,None],38.42,.345,.27)
wave=source('splash')
wave*=np.clip(np.arange(len(wave))/(R*.056),0,1)[:,None]
add(wave,breakpoint-.031,.54)
add(source('gulls'),54.27,.235,-.28)
# Track the nearby shoals and wingbeats. The broad swells peak as they pass the camera.
for at,duration,lo,hi,gain,pan in [
    (1.1,.52,62,490,.013,.51),(3.7,.75,65,430,.013,-.28),(6.7,.66,75,580,.012,.56),
    (12.95,.64,46,460,.012,-.54),(15.18,2.68,48,246,.019,.08),(20.2,1.96,38,160,.019,-.21),
    (24.72,2.84,38,195,.026,-.57),(26.15,2.49,44,209,.021,.49),
    (32.7,5.1,65,406,.016,.46),(34.34,4.5,53,248,.026,-.11),
    (35.68,3.41,132,612,.017,-.48),(36.13,2.91,260,1800,.008,-.59),
    (52.17,3.,40,197,.028,.17),(53.28,1.13,101,835,.03,-.13),(53.79,1.01,42,220,.056,.04)]:
    n=round(duration*R)
    shape=np.sin(np.arange(n)*np.pi/n)**2.13
    add(noise(lo,hi,n)*shape[:,None],at-duration/2,gain,pan)
mix*= (fade(0,.22)*fade(60,58.68))[:,None]
mix=np.tanh(mix*1.341)*.934
sf.write('work/soundtrack.wav',mix,R,subtype='PCM_24')
print('48kHz stereo, peak %.2f dB, RMS %.2f dB'%(20*np.log10(np.max(np.abs(mix))),20*np.log10(np.std(mix))))

if '--reel' in sys.argv:
    # This track follows the second movement, with the leap contacts
    # calculated from the same curves and water height as the live game.
    events=json.loads(subprocess.check_output(['node','scripts/showcase-cues.mjs']))
    N=32*R
    t=np.arange(N)/R
    rising=events['rise']
    air=fade(rising-.03,rising+.415)
    rush=fade(10.04,rising)*fade(rising+.45,rising)
    swim=fade(15.88,17.81)*fade(25.29,24.43)
    music=source('tide',63.75)[:N]
    mix=music*(.93+.15*swim-.205*fade(27.,28.4))[:,None]
    mix+=bed(source('depth'))*((.231+.242*rush)*(1-air))[:,None]
    mix+=bed(source('surface'))*((.358+.111*swim)*air)[:,None]
    add(calls[:N]*fade(10.93,8.3)[:len(calls),None],.54,.47,-.17)
    add(wave,rising-.037,.55)
    add(source('gulls'),rising+.35,.173,-.21)
    # Short filtered transients from the caudal stroke, and a shifting stereo
    # bed on both sides while the whale is moving through the sea.
    for at,width,lo,hi,gain,pan in [
      (1.43,.84,81,452,.016,-.4),(3.87,.97,62,920,.013,.46),
      (6.62,1.51,62,420,.012,.4),(9.34,.69,77,510,.017,-.36),
      (11.38,1.25,51,310,.029,.02),(12.03,.75,85,890,.031,.12),
      (16.52,1.11,52,153,.019,-.28),(19.81,1.21,73,160,.011,.13),
      (22.26,1.29,57,214,.018,-.1),(24.31,1.57,48,235,.013,.42)]:
        n=round(width*R)
        add(noise(lo,hi,n)*(np.sin(np.arange(n)*np.pi/n)**2.3)[:,None],at-width*.5,gain,pan)
    wash=noise(120,2390,N)
    mix+=wash*(swim*(.016+.005*np.sin(t*5.1)))[:,None]
    add(source('gulls'),23.24,.12,.23)
    for start,pitch,pan in [(.836,1430,-.49),(1.064,1730,-.25)]:
        v=np.arange(round(.155*R))/R
        a=np.sin(2*np.pi*pitch*(v+.64*v*v-.59*v**3))*np.sin(np.pi*v/.155)**2.6
        add(a[:,None],events['call']+start,.031,pan)
    for at,slot,size in events['times']:
        into=slot%2
        pan=.59 if into else -.61
        speed=1.21-.089*into+.034*slot
        splash=signal.resample_poly(wave,100,round(100*speed),axis=0)
        add(splash,at-.081,(.233+.078*into)*size,pan)
        n=int(R*(.85+.21*into))
        v=np.arange(n)/R
        fizz=noise(310,5410,n)*(np.exp(-v*4.41)*np.minimum(1,v*22))[:,None]
        add(fizz,at+.072,.042*size,pan*.76)
    mix*= (fade(0,.32)*fade(32,30.42))[:,None]
    mix=np.tanh(mix*1.38)*.932
    sf.write('work/showcase.wav',mix,R,subtype='PCM_24')
    print('Showcase 48kHz stereo, peak %.2f dB, RMS %.2f dB'%(20*np.log10(np.max(np.abs(mix))),20*np.log10(np.std(mix))))
