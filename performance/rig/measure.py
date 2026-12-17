"""Measure hip-relative feet and knee flexion from CMU ZYX BVH. No source frames shipped."""
import numpy as np,sys,json
from scipy.spatial.transform import Rotation
from scipy.signal import find_peaks
def read(path):
 lines=open(path).read().splitlines();i=lines.index('MOTION')
 dt=float(lines[i+2].split()[-1]);data=np.loadtxt(lines[i+3:])
 stack=[];xyz={};rot={};j=0;name=None
 for l in lines[:i]:
  t=l.split()
  if not t:continue
  if t[0] in ('ROOT','JOINT','End'):name=t[1]
  if t[0]=='{':stack.append(name)
  if t[0]=='}':stack.pop()
  if t[0]=='OFFSET':offset=np.array(t[1:],float)
  if t[0]!='CHANNELS':continue
  n=int(t[1]);r=Rotation.from_euler('ZYX',data[:,j+n-3:j+n],degrees=True);j+=n
  if len(stack)==1:xyz[name]=data[:,:3];rot[name]=r
  else:
   parent=stack[-2];xyz[name]=xyz[parent]+rot[parent].apply(offset);rot[name]=rot[parent]*r
 out={'frames':len(data),'dt':dt}
 for side in ['Left','Right']:
  foot=xyz[side+'Foot'];knee=xyz[side+'Leg'];hip=xyz[side+'UpLeg']
  v=foot-knee;w=knee-hip
  angle=np.degrees(np.arccos(np.clip(np.sum(v*w,axis=1)/np.linalg.norm(v,axis=1)/np.linalg.norm(w,axis=1),-1,1)))
  speed=np.linalg.norm(np.gradient(foot,axis=0),axis=1)
  speed[:3]=0;peak=speed.argmax();peaks=find_peaks(speed,distance=.32/dt,prominence=.25*speed.max())[0]
  win=max(0,peak-round(.4/dt))
  back=int(win+angle[win:peak+1].argmax())
  out[side]={'speedPeaks':peaks.tolist(),'maxSpeedFrame':int(peak),'maxFlexBefore':back,'flexDeg':round(angle[back],2),'flexAtPeak':round(angle[peak],2),'extensionSec':round((peak-back)*dt,3),'travelSec':round((peaks[-1]-peaks[0])*dt/max(1,len(peaks)-1),3) if len(peaks) else None}
 return out
print(json.dumps(dict(run=read(sys.argv[1]),kick=read(sys.argv[2])),indent=2))
