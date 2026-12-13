# Twelve instrumental miniatures for the local music player. MIDI pitches, quarter-note times.
import argparse
import math
import random
import shutil
import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy import signal

R=44100
TAU=math.tau
sin=np.sin
exp=np.exp


def tvec(s):
    return np.arange(int(R*s),dtype=np.float64)/R


def filt(x,hz,kind='lowpass',n=2):
    b,a=signal.butter(n,np.array(hz)/(R*.5),btype=kind)
    return signal.lfilter(b,a,x,axis=-1)


def band(x,hz): return filt(x,hz,'bandpass')


def rng(seed):
    return np.random.default_rng(seed)


def ramp(x):
    return np.clip(x,0,1)


def envelope(t,a,d,s,r):
    return (1-exp(-t/a))*exp(-t/d - np.maximum(t-s,0)/r)


def noise(size,seed):
    return rng(seed).standard_normal(size)


def drums(name,note):
    t=tvec(1.6)
    s=noise(t.size,note+80)
    if name in ('kick','softkick'):
        pitch=note
        phase=TAU*(pitch*t+2.7*(1-exp(-t/.026))+1.3*(1-exp(-t/.003)))
        body=sin(phase)*exp(-t/.115)+.13*sin(2*phase-.2)*exp(-t/.082)+.11*sin(3*phase-.1)*exp(-t/.047)
        body+=.16*band(s,[500,5100])*exp(-t/.009)
        y=np.tanh(1.55*body)*(1-exp(-t/.0005))
        if name=='softkick': y=filt(y,780)
    elif name in ('snare','brush','clap'):
        y=(.39*sin(TAU*(note*t+1.25*(1-exp(-t/.013))))+.17*sin(TAU*note*1.55*t))*exp(-t/.058)
        s=.44*band(s,[950,8700])+.74*band(s,[750,2300])
        if name=='brush': s=filt(s,4700)
        y+=s*exp(-t/.083)
        if name=='clap':
            y=s*exp(-t/.083)
            for dt in [.012,.023,.027]:
                y+=.73*s*exp(-np.maximum(0,t-dt)/.008)*ramp((t-dt)/.001)
        y=np.tanh(y*1.55)*ramp(t/(.006 if name=='brush' else .0008))
    elif name=='rim':
        y=(sin(1600*TAU*t)+.4*sin(1963*TAU*t)+.8*sin(858*TAU*t))*.43*exp(-t/.014)
        y=(y+band(s,[1800,7800])*exp(-t/.023))*ramp(t/.0006)
    elif name in ('hat','shk','open','wash'):
        s=band(s,[6350,15300])+.4*band(s,[8340,9230])
        s+=sum(.054*sin(TAU*f*t) for f in (6572,7699,10372,11151))
        a,d={'hat':(.0008,.029),'shk':(.014,.031),'open':(.002,.15),'wash':(.008,.35)}[name]
        y=s*(1-exp(-t/a))*exp(-t/d)
    else: raise KeyError(name)
    return y*ramp((t[-1]-t)/.012)


@lru_cache(600)
def voice(name,note):
    if name in ('kick','softkick','snare','brush','clap','hat','open','shk','rim','wash'):
        return drums(name,note).astype('f')
    f=440*2**((note-69)/12)
    t=tvec(5.0 if name in ('pad','piano','velvet','air','lead','organ') else 3.65)
    phase=TAU*f*t
    w=phase
    if name in ('piano','velvet'):
        steel=.000075+.00015*(f/650)**2
        d=2.57/(1.0+f/460)
        y=np.zeros_like(t)
        for k,amp in enumerate((1,.56,.25,.18,.09,.042,.013,.04,.015,.01),1):
            if f*k>9300: break
            p=phase*(k*(1+steel*k*k)**.5)+k*.4
            a=amp*exp(-t*((.67+.33*k**1.63)/d))
            if name=='velvet' and k>2: a*=.55
            y+=a*(.55*sin(p)+.26*sin(p*1.0016)+.19*sin(p*.9988))
        y+=.045*band(noise(len(t),note),[300,4100])*exp(-t/.031)
        y=.76*y*(1-exp(-t/.004))
    elif name=='ep':
        y=(sin(w+1.12*sin(2*w)*exp(-t/.18))+.105*sin(2*w)*exp(-t/.47)+.04*sin(7.01*w)*exp(-t/.049))
        y*=envelope(t,.005,1.63,2,.4)*(.92+.08*sin(t*TAU*4.4))
    elif name=='bell':
        y=sin(w+.3*sin(3*w)*exp(-t/.16))+.21*sin(2.005*w)*exp(-t/.3)+.23*sin(3.94*w)*exp(-t/.19)+.08*sin(6.65*w)*exp(-t/.13)
        y*=envelope(t,.007,1.25,1.8,.54)
    elif name in ('pluck','guitar'):
        dull=name=='pluck'
        y=0
        for k,a in enumerate((1.,.37,.46,.20,.12,.025,.12,.048,.014),1):
            if f*k>7800: break
            p=(w+.028*(1-exp(-t/.012)))*k*(1+.00002*k*k)
            y+=a*sin(p)*exp(-t*((1.37 if not dull else 3.37)+.17*k**2))
        y+=(.035 if dull else .12)*band(noise(len(t),note),[560,6200])*exp(-t/.017)
        y=.77*y*(1-exp(-t/.002))
    elif name=='mallet':
        y=(sin(w)+.36*sin(3.994*w)*exp(-t/.05)+.068*sin(8.65*w)*exp(-t/.016))*envelope(t,.002,.22,.55,.2)
    elif name in ('bass','sub'):
        w=w+.25*(1-exp(-t/.021))
        y=sin(w)+.4*sin(2*w)*exp(-t/.35)+.23*sin(3*w)*exp(-t/.18)+.12*sin(4*w)*exp(-t/.18)
        if name=='sub': y=.51*y+.49*sin(w)
        else: y+=.1*sin(w*6)*exp(-t/.055)
        y=np.tanh(1.23*y)*envelope(t,.007,1.17,3,.2)
    elif name=='pad':
        w=w+.17*sin(4.4*t+note)
        y=sum(sin(k*w*1.003)+sin(k*w*.9983)+sin(k*w*.9942) for k in (1,))*.42
        y+=.26*sin(2*w*1.001)+.18*sin(3*w*.996)+.07*sin(4*w*1.002)
        y*=envelope(t,.29,8.,4,.3)
    elif name=='organ':
        y=(sin(w)+.46*sin(2*w)+.12*sin(3.004*w)+.21*sin(4*w)+.052*sin(8*w))*envelope(t,.02,3.,3.8,.42)
        y*=.86+.19*sin(t*TAU*4.41)
    elif name=='air':
        p=w+.41*sin(5.1*TAU*t)*ramp(t/.34)-.44*(1-exp(-t/.018))
        y=sin(p)+.22*sin(2*p)+.09*sin(3*p)+.016*sin(5*p)
        y+=.029*band(noise(len(t),note),[700,5000])
        y*=envelope(t,.029,2.15,3.,.34)*(.95+.05*sin(t*TAU*5.1))
    elif name=='lead':
        p=w+.58*sin(4.7*TAU*t)*ramp(t/.32)+.36*(1-exp(-t/.027))
        y=sin(p)+.28*sin(p*2)*exp(-t/.8)+.25*sin(p*3)*exp(-t/.5)+.12*sin(p*5)*exp(-t/.26)
        y=.77*y*envelope(t,.012,1.17,2.7,.22)
    else: raise ValueError(name)
    return (y*ramp((t[-1]-t)/.19)).astype('f')

# Major and minor seventh, ninth and added-sixth voicings
CH={
'C':[36,52,55,59,62,67],'D':[38,53,57,60,64,69],'E':[40,52,55,59,62,67],
'F':[41,52,57,60,64,67],'G':[43,53,57,60,62,67],'A':[33,52,55,60,64,69],
'B':[35,50,55,59,62,69],'g':[43,53,55,59,62,69],'e':[40,52,56,59,62,68],
'f':[41,53,56,60,63,67],'a':[33,52,55,61,64,69],'b':[34,53,57,60,62,65],
'd':[38,54,57,60,64,69],'c':[36,52,55,57,60,64],'X':[40,52,55,60,64,67],
'Y':[43,52,55,60,65,69],'Z':[42,54,57,60,62,69]
}
# upper-case=middle octave, lowercase=upper, '-' sustains, '.' rests, one slot per eighth note
letters=dict(zip('CDEFGABcdefgabc',['60','62','64','65','67','69','71','72','74','76','77','79','81','83','72']))
scores = [
# semitone shift, tempo, harmony, keyboard style, lead, percussion, bass, two four-bar lyric phrases, swing amount, reverb
(2,98,'FGEA FDgC FGEA FDgc FGEA','ep','lead',1,'bass',
 '.A-c-d-e d-G--.GA B-d-G--E .A--G-ED .Fc-AG-F E-D-F-A- G-B-d-G- E----...',.056,.17),
(-3,118,'FGEA DgCc FGEA FDgC ACFE DGEA','guitar','piano',2,'bass',
 'A-G-Ace- d-c-B-G- .E-G-Bd- c--A-.GE A-G-Ace- f-e-d-A- B-G-DBd- c---.G-E',.01,.18),
(1,76,'CXFA DGBc FEGC FDgC','velvet','bell',0,'sub',
 'e--d-c-- .B--G--- A---G--E .c--B-A- .F-A-c-- d--G---D .E-G-Bd- c-----..',.008,.35),
(-2,91,'DAEg DAFG DAEg DAgC','pluck','air',3,'bass',
 '.F-Ac--d .c--A-G- .E-B-d-B .G--D--E F--A-c-A .E-GA-c- AG-.E-CD G----.A-',.035,.22),
(4,81,'FfCE AFDC FfCE FDgC','piano','velvet',0,'bass',
 'A---G-EC .G-F-.DE G-B-d-G- E--D-..E .c--B-A- G-E-CA-G F--E--D- E-------',0,.24),
(0,124,'ADGC ADGC FGEA FGEA DFGC ADgC','ep','pluck',4,'sub',
 '..c-.cBA .A-cd-A- .B-dd-BG E--G-.E- .A-c.e-c .d-BG-G- ..B-.B-G A---.E-G',.012,.16),
(-4,101,'CEFD GXFD CEFD GXgC CEFC','organ','guitar',5,'bass',
 'EG-.E-GA B-G-D-.E .A-.c-dc A-F-DA-- .G-Bd--G E-.G-c-- .c-AG-.D F--E--D-',.078,.19),
(3,78,'ADEF GEAe ADEF GEAe','ep','mallet',3,'sub',
 'c-A-EA-. D-F-A-c- B--G--B- .c-e-A-G G-.B-dB- .G-E-B-G c-A-.G-E B---E---',.084,.29),
(-1,110,'CEAG FgCc CEAG FgCc CEAC','piano','air',1,'bass',
 '.G-EG-B- G---E-G- .A-Ec--A G-B-G--D A--G-EC- .D-G-Bd- e-d-c-G- E------.',.04,.21),
(5,86,'DFCG AGEA DFEC AFgC','guitar','ep',5,'bass',
 'A-F-DA-. .A-c-A-G E---C-DE G-D--.BG A-C-E-G- B-G-D--G .G-Bd-BG E---.C--',.072,.21),
(-3,84,'FDCE AFDe FDCE ADgC','ep','organ',6,'sub',
 '.E-GA--E .F-.A-FD .E-G-B-G .D-E--.. .c-A.GE- .A-cA-GE .F-A--D- B--G--..',.091,.14),
(2,72,'CEAG FDgC CEAG FDgC','velvet','air',0,'sub',
 '.E--G-A- B-.G--ED .C-E--G- D---G--- .A--c-A- .F--A-GF D---B-G- C-------',.026,.32),
]

# A section is four bars. Harmony, eighth-note phrasing and instrumentation can
# move independently. Only use the timbres synthesized in the miniature engine.
panels={
    'i':('CXFA','....G--- .E------ ..A-c-G- E----...'),
    'a':('CXFA','e--d-c-- .B--G--- A---G--E .c--B-A-'),
    'b':('DGBc','.F-A-c-- d--G---D .E-G-Bd- c-----..'),
    'c':('FEAC','A--G-E-- B----.GA c--A-e-- d-c--...'),
    'd':('FDgC','.E-F-A-c d--A---F G--D-E-- E------.'),
    'e':('AFEg','c---B-A- .A--G--E B-G---D- .G---.Bd'),
    'f':('DFgC','F---E--D .c--A--- B---d-B- G----...'),
    'g':('FGEA','c--A--ce d---G-Ad B--G--E- A-c--.GA'),
    'h':('FDgC','A---G-E- F-A-c-A- G-D-G-B- c----...'),
    'j':('FfCE','.c----A- G--F--G- E--D--B- .G--....'),
    'k':('AFDg','A--Ec-A- G--.A-c- A--F--D- G----..D'),
    'l':('CEFD','E-----G- B------. A----... F---E-D-'),
    'm':('AgFE','E---A--- G----.d- c--A--G- B-----..'),
    'n':('FDgC','c---A--G .F--E-D- D-----B- c-------'),
    'p':('FDCE','.E-GA--E .F-.A-FD .E-G-B-G .D-E--..'),
    'q':('ADgC','.c-A.GE- .A-cA-GE .B-G--D- E--G--..'),
    'r':('AFDe','c-A-E--G A--.c-AG F-A-c-E- .B--E-..'),
    's':('CEAG','.E-G-c-G D---.G-B A-.c-A-E .G-DG-B-'),
    't':('FDgC','.A-G-Ac- .F-DA-c- B--G--D- .E--..G-'),
    'u':('DAFg','F--A-c-- A-G-Ec-- .c-.G-A- B-D--...'),
    'v':('CEAg','..E-.G-- B--G..E- .A-.c-A- G----...'),
    'w':('FfCE','.A--G-F- G--F-.G- .E-G-.DE G---B---'),
    'x':('ADgC','..A--GE- .F---.D- G-A--.B- E-------'),
    'z':('FDgC','.E--.G-- F--E-D-- .G---.B- c-------')
}
# Each letter identifies a four-bar section in the arrangement.
form={2:'iabcd efghj kabcd efghl jghn',10:'vprpq stust wupqr stu z'}


def section_instruments(idx,seq):
    if idx==2:
        keys='vvvvv evvvv pevvv evvvp vvpvv'.replace(' ','')
        solo='vbbaa ggbbv pvbaa ggbbv apbav'.replace(' ','')
        drive=[.57,.74,.76,.9,.8,.65,.7,1,.92,.55,.47,.61,.76,.91,.85,.73,.83,1.,.93,.49,.63,.67,1,.64]
        names={'v':'velvet','b':'bell','a':'air','e':'ep','p':'piano','g':'guitar'}
        return names[keys[seq]],names[solo[seq]],drive[seq]
    solo='geoeo aebaa gggoo aeogv'.replace(' ','')
    names={'g':'guitar','e':'ep','o':'organ','a':'air','b':'bell','v':'velvet'}
    return ('ep' if seq not in (5,8,10,15) else 'guitar'),names[solo[seq]],(.64 if seq in (0,10,18) else 1.0)


def render(idx):
    trans,bpm,chords,kbd,mel,kit,bass,melody,swing,rv=scores[idx]

    extended = idx in form
    if extended:
        panel = form[idx].replace(' ', '')
        bpm = 78 if idx == 2 else 84
        progression = ''.join(panels[x][0] for x in panel)
        phrases = ' '.join(panels[x][1] for x in panel).split()
        assert len(phrases) == len(progression) == (96 if idx == 2 else 76)
    else:
        progression = chords.replace(' ', '')
        phrases = melody.split()
    dynamics = 1
    for a in phrases: assert len(a)==8,(idx,a)
    rnd=random.Random(9951+idx)
    step=60/bpm
    final=len(progression)*4*step+.19
    dur = {2: 300.08, 10: 221.08}.get(idx, final + 4.1)
    arr=np.zeros((3,2,int(R*dur)),dtype='f')
    env=np.ones(arr.shape[-1],dtype='f')
    def add(name,note,b,lenb,gain,pan=0,track=0,exact=False):
        pos=.19+(b+(swing if abs(b%1-.5)<.01 else 0))*step
        if not exact: pos+=rnd.uniform(-.009,.009)
        i=int(R*pos)
        limit=min(arr.shape[-1]-i,int((lenb*step+(.11 if name!='pad' else .64))*R))
        if limit<=0: return
        sm=voice(name,note if track==2 else note+trans)
        z=sm[:limit].copy()
        if len(z)==limit:
            release=min(int(R*(.55 if name=='pad' else .11)),len(z))
            z[-release:]*=np.linspace(1,0,release)
        if idx==2 and name=='bell' and note>=80:gain*=.66
        if idx==2 and name=='air':gain*=.83
        if idx==2 and name=='sub':gain*=.84
        vel=gain*rnd.uniform(.93,1.055)*(.55+.45*dynamics)
        for c,p in enumerate([-1,1]):
            arr[track,c,i:i+len(z)]+=z*(vel*(1+p*pan)**.5)
        if name in ('kick','softkick'):
            n=min(len(env)-i,int(R*.32))
            t=np.arange(n)/R
            env[i:i+n]*=(1-(.32 if kit==4 else .21)*(1-exp(-t/.009))*exp(-t/.125))
    for bar,ch in enumerate(progression):
        root,*v=CH[ch]
        b=bar*4
        verse=bar//4
        j=bar%4
        if extended:
            kbd,mel,dynamics=section_instruments(idx,verse)
        if idx==2 and panel[verse] in 'lm' and j>1:mel='velvet'
        if idx==10 and verse in (4,6,12,16) and j==2:mel='guitar'

        near=bar==len(progression)-1
        intro=(bar<4 or (idx==10 and (verse in (10,18) or (j==3 and verse in (4,9,14)))))
        if not extended:
            intro = bar < 2 and kit != 4
        breakbar=(bar==len(progression)-4 or (bar==8 and len(progression)>16))
        # Distinct keyboard rhythms
        pattern=[
            [(0,3.85,1)],[(0,1.35,.92),(1.5,.78,.8),(3,.71,.84)],
            [(0,.42,1),(.5,.43,.66),(1.5,.43,.9),(2.5,.44,.88),(3,.32,.85),(3.5,.42,.65)],
            [(0,2.25,1),(2.5,1.17,.78)],[(0,1.25,1),(1.5,1.14,.87),(3,.8,.83)],
            [(.5,.44,.91),(1.5,.38,.96),(2.5,.4,.92),(3.5,.28,.85)],
            [(0,1.28,1),(1.75,.3,.7),(2.5,1.29,.89)]
        ][kit]
        if intro or breakbar or near: pattern=[(0,3.83,1.)]
        for off,ln,g in pattern:
            for m,n in enumerate(v[:4]):
                add(kbd,n,b+off+m*rnd.uniform(.009,.027),ln,.094*g if kbd!='organ' else .067*g,(-.46,.27,-.24,.51)[m])
        if idx == 2:
            with_pad = verse not in (0, 5, 10, 19, 21)
            arpeggio = verse not in (0, 5, 10, 19, 23)
        elif idx == 10:
            with_pad = verse in (3, 4, 7, 8, 9, 12, 13, 15, 16)
            arpeggio = verse in (4, 8, 9, 12, 16)
        else:
            with_pad = kit in (0, 2, 4) or verse % 2 or idx == 3
            arpeggio = kit in (0, 2) or (verse > 0 and kit in (1, 4, 5))
        if with_pad:
            for m,n in enumerate(v[:4]):
                add('pad',n,b+.024*m,4,.043 if kit in (0,4) else .033,(-.69,.64,-.33,.36)[m])
        if arpeggio:
            pat=[[0,1,2,3,4,3,2,1],[0,2,3,4,2,4,3,2],[1,3,2,1,4,3,1,2],[0,2,4,3,0,2,3,1]][idx%4]
            if j==3:pat=pat[::-1]
            if idx==2:
                if verse in (3,7,8,13,17,18,22):pat=[1,3,2,4,1,3,2,4]
                elif verse in (2,6,12,16):pat=[2,4,3,2,4,2,3,1]
                elif verse in (4,14,20,21):pat=[0,1,2,4,1,4,3,2]
            for k,m in enumerate(pat):
                if near and k>3:continue
                if kit==0 and k in ((0,3,6) if not extended or dynamics<.89 else (0,)):continue
                add('guitar' if kit in (0,1,4) else 'ep',v[m]+(12 if kit==4 else 0),b+.5*k,1.35,.071 if kit==0 else (.044 if extended else .058),(-.41,.42)[k%2])
        bp=[
            [(0,3.55,1)],[(0,1.27,1),(1.5,.4,.78),(2,1.23,.89),(3.5,.45,.68)],
            [(0,.75,1),(1,.37,.68),(1.5,.44,.76),(2,.86,.87),(3,.44,.78),(3.5,.4,.8)],
            [(0,1.95,1),(2.5,1.33,.86)],
            [(.03,.86,1),(1,.89,.94),(2,.89,.94),(3,.89,.89)],
            [(0,1.28,1),(1.5,.34,.73),(2,1.37,.88),(3.5,.28,.72)],
            [(0,1.56,1),(1.75,.63,.68),(2.5,1.2,.85)]
        ][kit]
        if intro or breakbar or near: bp=[(0,3.56,1.)]
        for off,ln,g in bp:
            note=root
            if off in (1.5,3.5): note=root+(7 if j%2 else 12)
            if off==3 and kit==4:note=root+12
            if off==2 and kit==5:note=root+7
            if off==1.75:note=root+12
            add(bass,note,b+off,ln,.245*g if kit!=0 else .177*g,0,1)
        # Main theme and counterpoints
        if extended:
            ph = phrases[bar]
            echo_bars = (3, 7, 8, 13, 17, 18, 22) if idx == 2 else (4, 7, 8, 12, 15, 16)
            double_lead = verse in echo_bars
            fill = dynamics > .69 and not near and (j == 3 or (dynamics > .9 and j == 1))
        else:
            ph = phrases[j + (verse % 2) * 4]
            if verse >= 2 and j in (1, 2):
                ph = phrases[j + 4]
            double_lead = verse >= 2
            fill = (verse >= 1 and not near and j in (3, 1)) or (idx == 7 and verse == 0)

        if near: ph={'A':'A-------','e':'E-------','G':'G-------','C':'c-------','c':'c-------','D':'D-------'}[ch]
        for k,letter in enumerate(ph):
            if letter in '-.':continue
            ln=1
            while k+ln<8 and ph[k+ln]=='-':ln+=1
            pitch=int(letters[letter])
            vol=(.196 if kit!=0 else .167)*(.91 if k%2 else 1)*(.86 if mel=='organ' else 1)
            add(mel,pitch,b+k*.5,ln*.5*(1.24 if mel in ['bell','piano','ep','velvet','guitar'] else .917),vol,.075)
            if double_lead and (k % 2 == 0 or kit == 4) and not near:
                add('bell' if mel!='bell' else 'velvet',pitch+12,b+k*.5+.017,ln*.55,.047,-.24)
        if fill:
            for pos,which in [(2.75,4),(3.25,3),(3.5,2)]:
                add('bell' if kit!=4 else 'mallet',v[which]+12,b+pos,.78,.043,.51)
        if idx==2 and verse in (7,8,13,14,17,18,22):
            if j in (0,2):add('wash',2,b,2,.027,-.42,2)
            for off in (0,2.5):add('softkick',54,b+off,1,.095,0,2)
            for k in (1,3,5,7):add('shk',k,b+k*.5,1,.021,.4,2)
            if j in (1,3):add('rim',187,b+3,1,.04,.45,2)
        if idx==2 and verse in (0,9,10,19,20,23):
            for a,m in enumerate([0,2,3,4,1]):
                if near and a>1:break
                add('pluck',v[m]+(12 if a in (2,3) else 0),b+a*.75,.9,.049,(-.46,.56)[a%2])
        if kit==0 or intro or breakbar or near:continue
        # Percussion groove
        kicks=[[],[0,1.5,2.5],[0,1.5,2,3.5],[0,2.5],[0,1,2,3],[0,2,2.75],[0,1.75,2.5]][kit].copy()
        if extended and verse in (2,3,5,7,11,15,17):kicks=[0,1.5,2.5,3.75] if j%2 else [0,2,2.75]
        if j==3 and kit!=4:kicks=kicks[:2]+[3.25]
        for off in kicks:add('kick' if kit in (1,2,4,6) else 'softkick',50+idx%9,b+off,2,.388 if off==0 else .34,0,2,True)
        for off in [1,3]:
            name=['','snare','snare','rim','clap','brush','snare'][kit]
            add(name,176+idx*4,b+off+.009,1.1,.237 if name!='rim' else .15,-.05,2)
            if kit in (2,4,6): add('clap' if kit!=4 else 'snare',210,b+off+.023,1.05,.102,.18,2)
        if j==3:
            for off in [3.5,3.75]: add('snare' if kit!=3 else 'rim',191,b+off,.55,.102,-.27,2)
        for k in range(8):
            muted=k%2==0
            name=('hat' if kit!=3 else 'shk')
            if (kit==4 and not muted) or (k==7 and j==1):name='open'
            add(name,idx+k,b+k/2,1,.046 if muted else .077,.26,2)
            if kit in (1,5,6) and k%3: add('shk',k,b+k/2+.25,.5,.045,-.42,2)
        if j==0:add('wash',idx,b,2.72,.061,-.39,2)
    # Resolve to the tonic where needed
    if progression[-1] not in ('C','c','A'):
        for k,n in enumerate(CH['C']):
            add('ep',n,4*len(progression)+k*.009,3.5,.093,-.16+k*.07)
    melodic=arr[0]
    # stereo rhythmic echoes
    delay=int(step*.75*R)
    for n in (1,2):
        melodic[:,delay*n:]+=arr[0,::-1,:-delay*n]*((.141 if kit==0 else .076)/n)
    # diffuse stereo studio impulse response
    rt=2.8 if kit==0 else 1.75
    t=tvec(rt)
    wet=np.zeros_like(melodic)
    src=np.mean(melodic,axis=0)+np.mean(arr[2],axis=0)*.23
    for c in range(2):
        ir=noise(len(t),30+c)*exp(-6*t/rt)*ramp((t-.021)/.046)
        ir=band(ir,[160,6800])
        ir/=np.linalg.norm(ir)
        for j,tm in enumerate((.033,.059,.072,.103)):ir[int((tm+c*.0031*(j+1))*R)]+=.31-j*.043
        wet[c]=signal.fftconvolve(src,ir.astype('f'))[:len(src)]
    mix=(melodic+wet*rv+arr[1])*env+arr[2]
    mix=band(mix,[29,15550])
    for c in range(2):
        mix[c]+=filt(mix[c],125,'lowpass')*.13
    mix*=ramp((np.arange(mix.shape[1])[::-1]/R)/3.44)
    avg=np.sqrt(np.mean(mix[:,:-4*R]**2))
    mix=np.tanh(mix*.195/avg)
    mix *= .9
    voice.cache_clear()
    return mix.T.astype('<f4').tobytes()


def encode(idx, path):
    if idx == 2:
        codec = ['-c:a', 'flac', '-sample_fmt', 's16', '-compression_level', '8']
    else:
        codec = ['-c:a', 'libvorbis', '-q:a', '4.25' if idx == 10 else '3.3']
    subprocess.run([
        'ffmpeg', '-nostdin', '-n', '-v', 'error', '-f', 'f32le', '-ac', '2',
        '-ar', str(R), '-i', 'pipe:0', *codec, str(path)
    ], input=render(idx), check=True)


def pcm_digest(path):
    # Ogg assigns stream serial numbers at encode time. Compare decoded audio.
    return subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(path),
        '-map', '0:a:0', '-c:a', 'pcm_f32le', '-f', 'hash', '-hash', 'sha256', '-'
    ], text=True).strip()


def main():
    here = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description='合成 Mori 1.1 的 12 首器乐示例')
    parser.add_argument('tracks', nargs='*', type=int, metavar='ID', help='编号 0 到 11，省略时合成全部')
    parser.add_argument('--out', type=Path, default=here / 'rendered', help='新输出目录，默认在脚本旁的 rendered 目录')
    parser.add_argument('--check', action='store_true', help='与 app/media 中对应音频的解码样本比较')
    args = parser.parse_args()
    ids = list(dict.fromkeys(args.tracks)) or list(range(len(scores)))
    if any(idx not in range(len(scores)) for idx in ids):
        parser.error('曲目编号应在 0 到 11 之间')
    if not shutil.which('ffmpeg'):
        parser.error('请先安装带有 libvorbis 和 FLAC 编码器的 FFmpeg')
    paths = [Path(f"{idx}.flac" if idx == 2 else f"{idx}.ogg") for idx in ids]
    reference = here.parents[1] / 'app' / 'media'
    if args.check and not all((reference / path).is_file() for path in paths):
        parser.error(f'找不到对照音频，请检查 {reference}')
    output = args.out.expanduser().resolve()
    if output.is_relative_to(here.parents[1] / 'app'):
        parser.error('请在 app 目录之外生成试听文件')
    try:
        output.mkdir(parents=True, exist_ok=False)
    except FileExistsError:
        parser.error(f'目标已存在，请用 --out 选择新的目录。当前路径为 {output}')
    failed = []
    for idx, name in zip(ids, paths):
        target = output / name
        print(f'正在合成 {target}', flush=True)
        encode(idx, target)
        if args.check:
            if pcm_digest(target) == pcm_digest(reference / name):
                print(f'{name} 解码样本一致', flush=True)
            else:
                failed.append(str(name))
    if failed:
        raise SystemExit('这些文件的解码样本与参考音频不同 ' + '、'.join(failed))


if __name__ == '__main__':
    main()
