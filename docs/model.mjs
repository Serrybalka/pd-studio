// PD Studio • RU/EN intent extraction and a conditional autoregressive note model.
import layers from './weights.mjs';
export const GENRES=['Deep House','Synthwave','Techno','Ambient','Lo-fi','Drum & Bass'];
export const LENGTHS=[10,15,20,30,60];
const tempos=[122,102,132,78,83,172], drive=[.67,.55,.88,.22,.33,.92];
const genreWords=[
 /deep[ -]?house|house|хаус|хауз|диско|танцев|клубн|фанк|groov|dance|disco/,
 /synth[ -]?wave|synthpop|ретро|синт[ -]?[ув]ейв|неон|80[ -]?е|аркад|киберпанк|cyberpunk|retrowave|неонов|night drive|synth wave/,
 /techno|техно(?!лог)|рейв|индустри|industrial|rave|dark club|минимал тех/,
 /ambient|[эа]мби[еэ]нт|атмосфер|космо|медит|невесом|релакс|space|relax|ethereal|пространств|сонн|для сна/,
 /lo[ -]?fi|лоу?[ -]?фай|уют|винил|vinyl|кафе|coffee|study|уч[её]б|расслаб|хип[ -]?хоп|jazz|джаз|chillhop/,
 /drum\s*(and|[&'n]+)?\s*bass|драм[ -]?(?:энд|н)?[ -]?б[еэ]йс|днб|dnb|breakbeat|брейкбит|джангл|jungle/
];
const explicit=[/house|хаус|хауз/i,/synth[ -]?wave|синт[ -]?[ув]ейв|ретровейв|synthpop/,/techno|техно(?!лог)/,/ambient|[эа]мби[еэ]нт/,/lo[ -]?fi|лоу?[ -]?фай/,genreWords[5]];
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b));
const invalid=()=>{throw new RangeError('Проверьте текст и параметры трека')};
export function parse(options){
 if(!options||typeof options.prompt!=='string')invalid();
 const p=options.prompt.trim().toLowerCase().replace(/ё/g,'е');
 if(p.length>500||!p||!/[а-яa-z0-9]/i.test(p))invalid();
 const any=re=>re.test(p),none=re=>new RegExp('(?:без|убери|никак(?:их|ого|ой)|no|without)\\s+(?:\\S+\\s+)?(?:'+re+')','i').test(p);
 const id=options.style??-1,seconds=options.seconds??15;
 if(!Number.isInteger(id)||id< -1||id>5||!LENGTHS.includes(seconds))invalid();
 const literal=explicit.findIndex(any),match=genreWords.findIndex(any);
 const style=id>=0?id:literal>=0?literal:match>=0?match:0;
 const named=p.match(/(\d{2,3})\s*(?:bpm|бпм|удар|уд\/)/i) || p.match(/(?:темп|bpm|бпм)\s*[:=]?\s*(\d{2,3})/);
 const ener=options.energy??-1,tempo=options.bpm??0;
 if(!Number.isInteger(tempo)||(tempo!==0&&(tempo<60||tempo>190))||!Number.isInteger(ener)||ener< -1||ener>100)invalid();
 const hard=any(/мощ|энерг|драйв|плотн|жестк|агрес|быстр|скорост|кач[аё]|гонк|fast|power|punch|heavy|intense|energetic|hard/);
 const soft=any(/спокой|мягк|тих|воздуш|для фон|фонова|нежн|размерен|медлен|ровн|soft|gentle|slow|calm|dream|chill/);
 const bright=any(/светл|радост|весел|летн|солн|утр|тепл|позитив|счаст|мажор|happy|bright|cheer|uplift|major|sun|warm/);
 const dark=any(/темн|мрач|ноч|тревож|минор|печал|груст|драмат|глубок|dark|night|sad|minor|brood|deep bass/);
 const bpm=tempo||clamp(Number(named?.[1])||tempos[style]+(any(/быстр|fast|ускор/)?12:any(/медлен|slow/)?-14:0),60,190);
 const energy=ener>=0?ener/100:clamp(drive[style]+.23*(+hard- +soft),.12,1);
 const piano=any(/пиан|фортеп|клавиш|piano|rhodes|рояль|электропи/)&&!none('пиан|фортеп|роял|клавиш|piano');
 const timbre=piano?'keys':any(/колокол|кристалл|стекл|звонк|bells?|glass|chime/)?'glass':any(/гитар|струн|guitar|pluck|плак/)?'pluck':style===4?'keys':style===3?'glass':'synth';
 const drums=!none('ритм|удар|бит|боч|перкус|барабан|драм|drums?|percussion|kick|beat')&&!any(/beatless|drumless/)&&(style!==3||any(/бит|бочк|ударн|перкус|ритм|beat|drum|kick|пульс/));
 const bass=!none('бас|bass|низк'),bassBoost=any(/глубок.{0,8}бас|саб|мощн.{0,9}бас|плотн.{0,8}бас|кач.{0,9}бас|sub.?bass|heavy bass|deep bass/);
 const arp=!none('арпед|arp')&&(any(/арпед|arpegg|sequence|перелив|секвен/)||style===1||style===2||style===5);
 const pad=!none('п[еэ]д|атмосф|аккорд|pad'),lead=!none('мелоди|сол[оа]|лид|lead|melody');
 const voice=options.voice??'auto';if(!['auto','on','off'].includes(voice))invalid();
 const vocal=voice==='on'||(voice==='auto'&&any(/вокал|голос|хор(?:а|ом|ов|\s|$)|пени[ея]|vocal|voice|choir|vocoder|вокодер/)&&!none('вокал|голос|хор|пени|vocal|voice|choir'));
 const layers=[drums&&'Бит',bass&&'Бас',lead&&({keys:'Клавиши',pluck:'Струны',glass:'Колокола',synth:'Синтезатор'}[timbre]),arp&&'Арпеджио',pad&&'Пэд',vocal&&'Синт-хор'].filter(Boolean);
 if(!layers.length)invalid();
 return {style,seconds,bpm,energy,major:bright&&!dark,dark,timbre,drums,bass,bassBoost,arp,pad,lead,vocal,layers,
  airy:any(/воздуш|реверб|эхо|простор|космо|атмосфер|reverb|space|dream|airy/),
  sparse:any(/редк|минимал|лаконич|мало нот|sparse|minimal/),swing:style===4?.72:style===0?.34:.12};
}
export function randomSeed(seed){
 let x=seed>>>0;
 return ()=>{x=(x+0x6d2b79f5)|0;let t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296};
}
// 50 inputs: two previous degrees, chord, pulse, style and continuous features.
// 15 classes: two diatonic octaves or a rest. Sample, then reprise and vary a phrase.
function predict(prev,prev2,chord,phase,m,gap,rand){
 let x=new Float64Array(50);
 x[prev]=x[14+prev2]=x[28+chord]=x[35+(phase%4)]=x[39+m.style]=1;
 x[45]=m.energy;x[46]=m.swing;x[47]=Math.min(1,gap/4);x[48]=Math.sin(phase*Math.PI/8);x[49]=Math.cos(phase*Math.PI/8);
 for(const {size,w,b} of layers){
  const out=new Float64Array(size);
  for(let i=0,k=0;i<size;i++){
   let acc=b[i];for(let j=0;j<x.length;j++,k++)acc+=x[j]*w[k];
   out[i]=size===15?Math.exp(acc):Math.tanh(acc);
  }
  x=out;
 }
 x[14]*=gap>3?.12:m.sparse?2.45:m.style===3?1.35:1.04;
 if(phase===0&&gap>0)x[14]*=.09;
 let target=rand()*x.reduce((s,n)=>s+n,0);
 for(let i=0;i<15;i++)if((target-=x[i])<=0)return i;
 return 14;
}
export function sequence(m,seed){
 const rand=randomSeed(seed),pick=arr=>arr[Math.floor(rand()*arr.length)];
 const scale=m.major?[0,2,4,5,7,9,11]:[0,2,3,5,7,8,10];
 const tonic=pick([0,2,4,5,7,9,10]);
 const pitch=n=>tonic+scale[(n%7+7)%7]+Math.floor(n/7)*12;
 const chords=pick(m.major?[[0,4,5,3],[0,2,3,4],[3,0,5,4],[0,5,1,3]]:m.style===2?[[0,0,5,3],[0,0,6,0],[0,5,0,3]]:[[0,5,2,6],[0,3,5,4],[0,6,3,5],[0,2,6,3],[5,6,0,2]]);
 let previous=pick([4,7,9]),penult=7,gap=2;
 const barCount=Math.ceil(m.seconds*m.bpm/240),bars=[],themes=[];
 for(let bar=0;bar<barCount;bar++){
  const chord=chords[bar%4],theme=themes[bar%2],notes=[];
  for(let step=0;step<16;step++){
   let n=predict(previous,penult,chord,step,m,gap,rand);
   if(theme&&step<12&&rand()<.86){
    const orig=theme[step];n=orig===14?14:clamp(orig+((chord-chords[bar%2]+10)%7-3),1,13);
   }
   if(n!==14){penult=previous;previous=n;gap=0}else gap++;
   notes.push(n);
  }
  if(bar<2)themes.push(notes);
  bars.push({chord,notes});
 }
 return {pitch,tonic,bars};
}
