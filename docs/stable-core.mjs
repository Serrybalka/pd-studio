// Stable Audio 3 Small Music, bundled 4-bit graphs by lsb. All math is client-side.
import {parse,GENRES,randomSeed} from './model.mjs?v=6';
export const rate=44100;
export const revision='d523962dc41a9c632a4928ff9e02538bb11f1806';
export const repo='https://huggingface.co/lsb/stable-audio-3-small-music-onnx';
export const cacheName='pd-sa3-'+revision;
const palettes=[
 'shuffling house percussion, a warm rounded bass groove, syncopated electric piano chords',
 'wide analogue synthesizers, lush nostalgic pads, a rounded bassline and punchy gated snares',
 'deep punchy kick, rolling low end, evolving filtered stabs and intricate metallic percussion',
 'wide evolving textures, subtle felt piano, long shimmering reverb, spacious soundscape',
 'dusty swung drums, intimate mellow Rhodes chords, warm tape texture, detailed acoustic percussion',
 'fast rolling breakbeats, deep sub bass, lush soulful chords and a spacious lead'
];
const words=[
 [/кино|эпич|оркестр/,'cinematic, dramatic dynamics'],[/дожд/,'soft rain ambience'],[/океан|море|волн/,'ocean waves'],
 [/ночн|ночь/,'nocturnal atmosphere'],[/танц|клуб/,'dancefloor energy'],[/глубок.{0,8}бас|саб/,'deep sub bass'],
 [/пианино|роял|фортеп/,'expressive acoustic piano'],[/гитар/,'clean electric guitar'],[/струн|скрип/,'orchestral strings'],
 [/клавиш|электропиан/,'mellow electric piano'],[/духов|саксоф/,'soulful saxophone'],[/колокол|стекл/,'glassy bells'],
 [/презентац|для работ|фонова/,'subtle polished background music, understated hook'],
 [/воздуш|невесом/,'airy'],[/космо|звезд/,'cosmic, weightless'],[/джаз/,'jazzy harmonies'],
 [/акустич/,'natural acoustic instruments'],[/пленк|кассет|винил/,'vintage tape saturation'],
 [/аналог|ретро/,'warm analog synths'],[/тревож|напряж/,'building suspense'],[/светл|утро|солн/,'uplifting, bright'],
 [/пульс|ритмич/,'pulsating groove'],[/меланхол|груст/,'bittersweet'],[/синкоп/,'syncopated'],
 [/мелодич|запоминающ/,'expressive memorable melodic motif'],[/минимал|лаконич/,'minimal arrangement'],
 [/плотн|мощн/,'powerful'],[/эхо|реверб/,'deep reverb tails'],[/шум города|городск/,'urban atmosphere']
];
export function promptFor(o){
 const p=parse(o),raw=o.prompt.trim(),s=raw.toLowerCase().replace(/ё/g,'е');
 const plain=s.replace(/(?:без|убери|никак(?:их|ого|ой)|no|without)\s+(?:мягк\S*\s+|глубок\S*\s+)?[^,.;\s]+/gu,'');
 const filtered=raw.replace(/\b\d{2,3}\s*(?:bpm|бпм)/gi,'').replace(/\s*[,.;]+\s*$/,'');
 const en=filtered.split(/[,;.!?\n]/).filter(t=>/[a-z]{3}/i.test(t)&&!/[а-яё]/i.test(t)).join(', ');
 const terms=[GENRES[p.style],p.bpm+' BPM',p.vocal?'wordless airy choir textures':'instrumental',
  p.energy<.38?'gentle and restrained':p.energy>.72?'high energy, driving rhythm':'medium energy',
  p.dark?'moody, minor key':p.major?'bright major key':'',en];
 for(const [re,t] of words)if(re.test(plain))terms.push(t);
 if(p.arp)terms.push('smooth flowing arpeggios');
 if(!p.drums)terms.push('beatless, no drums');if(!p.bass)terms.push('no bass');
 if(!p.lead)terms.push('backing track without a lead melody');
 if(!p.pad)terms.push('no pads');
 if(!en&&p.drums&&p.bass&&p.lead&&p.pad)terms.push(palettes[p.style]);
 else if(!en&&p.style===3&&!p.drums&&p.pad)terms.push('slowly evolving ethereal textures, spacious reverb');
 if(!en&&/[а-яё]/i.test(raw))terms.push(filtered);
 terms.push('studio recording, polished stereo mix, detailed natural timbres');
 return terms.filter(Boolean).join(', ');
}
export function schedule(n=8){
 return Array.from({length:n+1},(_,i)=>i===0?1:i===n?0:1/(1+Math.exp(2-8.2*(1-i/n))));
}
export function normal(seed){
 const r=randomSeed(seed);let spare;
 return ()=>{
  if(spare!==undefined){const t=spare;spare=undefined;return t}
  const a=Math.sqrt(-2*Math.log(1-r())),b=r()*Math.PI*2;
  spare=a*Math.sin(b);return a*Math.cos(b);
 };
}
export function pcm(signal,seconds){
 const n=seconds*rate,total=signal.data.length/2,interleaved=signal.dims.at(-1)===2;
 if(total<n||!Number.isInteger(total))throw Error('Неполный звук от декодера');
 const ch=(i,k)=>signal.data[interleaved?2*i+k:i+total*k];
 const buf=new ArrayBuffer(44+4*n),v=new DataView(buf),out=new Int16Array(buf,44);
 const text=(p,s)=>{for(let i=0;i<s.length;++i)v.setUint8(p+i,s.charCodeAt(i))};
 const a=(p,x)=>v.setUint32(p,x,true),b=(p,x)=>v.setUint16(p,x,true);
 text(0,'RIFF');a(4,buf.byteLength-8);text(8,'WAVEfmt ');a(16,16);b(20,1);b(22,2);
 a(24,rate);a(28,rate*4);b(32,4);b(34,16);text(36,'data');a(40,4*n);
 let peak=0,power=0,stereo=0;
 for(let i=0;i<n;++i){
  const l=ch(i,0),r=ch(i,1);peak=Math.max(peak,Math.abs(l),Math.abs(r));power+=l*l+r*r;stereo+=Math.abs(l-r);
 }
 const rms=Math.sqrt(power/(2*n));
 if(!Number.isFinite(peak)||rms<.00015||peak>30)throw Error('Некорректный сигнал. Попробуйте другое описание');
 const level=Math.min(.945/peak,.15/rms,4);
 for(let i=0;i<n;++i){
  const amp=32767*level*Math.min(1,i/(.008*rate),(n-1-i)/(.22*rate));
  out[2*i]=Math.round(amp*ch(i,0));out[2*i+1]=Math.round(amp*ch(i,1));
 }
 return {buffer:buf,stats:{peak:Math.round(20*Math.log10(peak*level)*10)/10,rms:Math.round(20*Math.log10(rms*level)*10)/10,stereo:stereo/n>.00001}};
}
