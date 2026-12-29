import {clamp,parse,sequence,randomSeed} from './model.mjs?v=6';
export const SR=32000;
const tau=Math.PI*2, table=new Float32Array(65536);
for(let i=0;i<65536;i++)table[i]=Math.sin(i*tau/65536);
const sin=p=>table[(p*65536)&65535],hz=n=>440*2**((n-69)/12);
const fx=(rate)=>Math.exp(-1/(rate*SR));
function wav(l,r){
 const ab=new ArrayBuffer(44+l.length*4),v=new DataView(ab);
 function tag(i,s){for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j))}
 tag(0,'RIFF');v.setUint32(4,ab.byteLength-8,true);tag(8,'WAVEfmt ');v.setUint32(16,16,true);
 v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,SR,true);v.setUint32(28,SR*4,true);
 v.setUint16(32,4,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,l.length*4,true);
 let mx=.01,pow=0;
 for(let i=0;i<l.length;i++){mx=Math.max(mx,Math.abs(l[i]),Math.abs(r[i]));pow+=l[i]**2+r[i]**2}
 if(!Number.isFinite(pow)||pow<.0001)throw Error('Пустой сигнал');
 const gain=Math.min(2.28/mx,.192/Math.sqrt(pow/(2*l.length)));
 for(let i=0;i<l.length;i++){
  v.setInt16(44+4*i,Math.round(31200*Math.tanh(l[i]*gain)),true);
  v.setInt16(46+4*i,Math.round(31200*Math.tanh(r[i]*gain)),true);
 }
 return ab;
}
export function generate(o,progress=()=>{}){
 const m=parse(o),seed=Number(o.seed)>>>0,{pitch,bars}=sequence(m,seed);
 const random=randomSeed(seed^0x5361185),noise=()=>random()*2-1;
 const n=SR*m.seconds,beat=60/m.bpm,six=beat/4,bar=beat*4;
 const z=()=>new Float32Array(n),l=z(),r=z(),dr=z(),duck=z(),sendL=z(),sendR=z();
 const sample=t=>Math.max(0,Math.round(t*SR)),style=m.style,vibe=m.energy;
 const ech=m.airy?.39:style===3?.48:.245;
 function instrument(kind,at,length,midi,level,pan,send){
  const first=sample(at),end=Math.min(n,first+sample(length)),len=end-first;
  if(len<=1)return;
  const f=hz(midi),delta=f/SR,el=level*Math.sqrt(1-pan),er=level*Math.sqrt(1+pan);
  const phase=random(),ph2=random();
  const isPad=kind==='pad',isBass=kind==='bass',isChoir=kind==='choir';
  const attack=isPad?.14:isChoir?.07:isBass?.005:kind==='synth'?.012:.003;
  const A=1/(attack*SR),release=Math.min(.48*len,(isPad?.48:isChoir?.22:isBass?.035:.09)*SR);
  const dec=fx(isPad?1.82:isBass?.49:isChoir?.73:kind==='keys'?.47:kind==='glass'?.31:kind==='arp'?.12:.235);
  const modDec=fx(kind==='keys'?.085:.19),sustain=isPad?.63:isBass?.55:isChoir?.56:.027;
  const harmonic=Math.max(2,Math.round((m.dark?515:750)/f)),second=Math.max(harmonic+1,Math.round((m.dark?985:1210)/f));
  let mod=1,env=1,filter=0;
  for(let i=0,j=first;j<end;i++,j++){
   const p=i*delta,u=i/SR;
   const amp=Math.min(1,i*A)*(sustain+(1-sustain)*env)*Math.min(1,(len-i)/release);
   let val,side=0;
   if(isBass){
    const wobble=style===5?.18+.135*sin(u*3.2):.072;
    val=.81*sin(p)+.28*sin(p*2+wobble*sin(p*3))+.11*sin(p*3+.07*mod*sin(p))+.054*mod*sin(5*p);
    if(style===2||style===5)val+=.17*sin(2*p+.22*mod*sin(4*p));
   }else if(isPad){
    const breathe=.71+.29*sin(.29*u+ph2);
    val=.38*sin(p+phase)+.29*sin(1.004*p+ph2)+.24*sin(.996*p)+breathe*(.18*sin(2*p+ph2)+.102*sin(3*p+phase)+.066*sin(4.001*p)+.046*sin(5*p+ph2));
    side=.18*sin(p*1.006+phase)-.17*sin(.995*p+ph2)+.067*sin(2.009*p);
   }else if(isChoir){
    const ph=p+.018*sin(u*5.2+phase);
    val=.39*sin(ph)+.25*sin(ph*1.004)+.27*sin(ph*harmonic)+.18*sin(ph*(harmonic+.012))+.14*sin(ph*second)+.09*sin(ph*(second+1))+.045*noise();
    side=.18*sin(ph*1.008+ph2)-.14*sin(ph*.992+phase);
    val*=.87+.13*sin(.73*u+phase);
   }else if(kind==='keys'){
    val=.82*sin(p+.091*mod*sin(3.008*p))+.19*env*sin(2.002*p)+.10*mod*sin(5.01*p);
    side=.105*sin(p*1.003+phase);
   }else if(kind==='glass'){
    val=.69*sin(p+.113*mod*sin(2.01*p))+.15*sin(p*2.002)+.11*mod*sin(4.16*p)+.045*mod*sin(6.6*p);
   }else if(kind==='pluck'||kind==='arp'){
    val=.67*sin(p+.062*mod*sin(2*p))+.2*mod*sin(2*p)+.112*mod*sin(3*p)+.05*mod*mod*noise();
    side=.106*sin(p*.997+phase);
   }else{
    const bright=m.dark?.47:.87;
    val=.44*sin(p)+.24*sin(p*.996)+.21*sin(p*1.004)+bright*mod*(.25*sin(2*p)+.145*sin(3.002*p)+.085*sin(4*p)+.075*sin(5*p)+.046*sin(6*p));
    side=.17*sin(p*1.005+phase)-.125*sin(p*.996+ph2);
   }
   filter+=((kind==='bass'?.22:style===4?.36:.74))*(val-filter);
   const a=amp*(filter+side)*el,b=amp*(filter-side)*er;
   l[j]+=a;r[j]+=b;sendL[j]+=a*send;sendR[j]+=b*send;env*=dec;mod*=modDec;
  }
 }
 function hit(kind,time,amp){
  const from=sample(time),kick=kind===0,clap=kind===1,open=kind===3;
  const to=Math.min(n,from+sample(kick?.48:clap?.25:open?.21:.07));
  let last=0,lower=0,env=1,ph=0,mult=1;
  const decay=fx(kick?(style===5?.078:.122):clap?.054:open?.061:.016),bend=fx(.024);
  for(let i=0,j=from;j<to;j++,i++){
   const x=noise(),hi=x-last;last=x;lower+=.24*(hi-lower);
   let val=0;
   if(kick){
    ph+=((style===2?47:51)+132*mult)/SR;
    val=(sin(ph)*(.81+.15*mult)+.132*mult*sin(ph*2)+hi*.11*mult*mult)*Math.min(1,i/16);
    duck[j]=Math.max(duck[j],env);
   }else if(clap){
    const t=i/SR;ph+=185/SR;
    const early=t<.028&&t%.009<.005;
    val=(.34*sin(ph)*mult+(lower*2.58+.29*hi)*(early?1.42:.77));
   }else val=(hi-1.6*lower)*(.53+.22*sin(i*.238));
   dr[j]+=amp*env*val*Math.min(1,(to-j)/90);env*=decay;mult*=bend;
  }
 }
 progress(.09);
 const pattern=[0,2,4,7,9,7,4,2],sequenceOffset=Math.floor(random()*4);
 for(let b=0;b<bars.length;b++){
  const {chord,notes}=bars[b],start=b*bar,lastBar=b===bars.length-1,closing=m.seconds-.37;
  const time=i=>start+six*(i+((i%2)?.28*m.swing:0)),first=b===0;
  const tone=d=>pitch(chord+d);
  const voicing=style===2?[0,4,7]:m.major?[0,2,4,8]:[0,2,4,6];
  if(m.pad&&start<closing){
   voicing.forEach((v,i)=>{
    const note=48+tone(v)-(tone(v)>22?12:0);
    instrument('pad',start+i*.013,bar+.44,note,(style===3?.137:style===4?.084:.071)*(m.dark?.87:1),[-.47,.38,-.16,.52][i],.44);
   });
  }
  if(m.vocal&&start<closing){
   instrument('choir',start+.028,bar+.13,48+tone(4),.103,-.2,.53);
   instrument('choir',start+.063,bar*.88,48+tone(7),.079,.3,.64);
  }
  if(m.bass){
   let root=36+tone(0);if(root>44)root-=12;
   const pulses=style===3?[0]:style===4?[0,7,10]:style===5?[0,3,7,10,14]:style===1?[0,2,4,6,8,10,12,14]:style===2?[2,6,10,14]:[2,5,6,10,13,14];
   pulses.forEach((p,i)=>{
    if(time(p)>closing)return;
    const dur=Math.min((pulses[i+1]??16)-p,style===3?16:style===4?4.6:style===5?3:1.75);
    instrument('bass',time(p),six*dur*.98,root+(style===1&&i%3===2?12:0),(m.bassBoost?.341:.246)*(style===3?.56:1)*(i%2?.87:1),0,.005);
   });
  }
  for(let i=0;i<16;i++){
   const at=time(i);if(at>=closing)break;
   if(m.drums){
    const half=style===5||style===4;
    const kicks=style===5?[0,10,7]:style===4?[0,7,10]:[0,4,8,12];
    if(kicks.includes(i))hit(0,at,(.33+.195*vibe)*(style===3?.61:1)*(i===7?.65:1));
    if((i===4||i===12)&&(!first||vibe>.25))hit(1,at+(style===4?.016:.002),(.138+.14*vibe)*(half?1.16:.92));
    if(i%2===0||(vibe>.58&&random()<.47)){
     const off=i%4===2;
     hit(off&&style!==4?3:2,at,(off?.13:i%2?.05:.07)*(.48+.64*vibe)*(.85+.15*random()));
    }
    if(i===15&&b%4===3&&!lastBar)hit(1,at,.104);
   }
   if(m.arp&&i%(style===2||style===5?2:1)===0&&(!m.sparse||i%4===2)){
    const deg=pattern[(i+sequenceOffset+(b%2)*2)%8];
    instrument('arp',at,six*2.2,60+tone(deg),(.031+.027*vibe)*(i%4===0?1.22:.91),.47*sin(i*.17),.64);
   }
   if(m.lead&&notes[i]!==14){
    let gap=1;while(gap<6&&notes[i+gap]===14)gap++;
    let key=48+pitch(notes[i]);if(key<57)key+=12;if(key>80)key-=12;
    const dur=style===3?1.38:Math.max(.115,Math.min(.83,six*(gap+(m.timbre==='keys'?.8:.25))));
    instrument(m.timbre,at,dur,key,(style===2?.095:.14)*(i%4===0?1.12:.9)*(.93+.12*random()),noise()*.155,1);
   }
  }
  progress(.1+.62*(b+1)/bars.length);
 }
 const dl=sample(beat*.75),drt=sample(beat*.5),fb=m.airy?.435:.345;
 let f1=0,f2=0,oldL=0,oldR=0,hpL=0,hpR=0;
 const space=[.037,.053,.071,.089].map((t,i)=>({delay:new Float32Array(sample(t)),p:0,tail:0,side:i%2}));
 for(let i=0;i<n;i++){
  f1+=.22*((i>=dl?sendL[i-dl]:0)-f1);f2+=.2*((i>=drt?sendR[i-drt]:0)-f2);
  sendR[i]+=f1*fb;sendL[i]+=f2*fb;
  let wetL=0,wetR=0;
  const dry=(sendL[i]+sendR[i])*.5;
  for(const bus of space){
   const a=bus.delay[bus.p];bus.tail+=.44*(a-bus.tail);
   bus.delay[bus.p]=dry+bus.tail*(m.airy?.796:.672);
   if(++bus.p===bus.delay.length)bus.p=0;
   if(bus.side)wetR+=a;else wetL+=a;
  }
  const pad=1-duck[i]*(.28+.28*vibe);
  const gain=clamp(i/210)*clamp((n-i)/(SR*(style===3?1.28:.56)));
  const x=dr[i]+(l[i]+ech*(f2+.3*wetL))*pad,y=dr[i]+(r[i]+ech*(f1+.3*wetR))*pad;
  hpL=.996*hpL+x-oldL;hpR=.996*hpR+y-oldR;oldL=x;oldR=y;
  l[i]=hpL*gain;r[i]=hpR*gain;
 }
 progress(.9);
 return wav(l,r);
}
