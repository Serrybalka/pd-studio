import {ready,confirmFirst,runStudio,tell,clearCache} from './stable-ui.mjs?v=6';
import { GENRES,parse,clamp } from './model.mjs?v=6';
import { illustration,jacket,timeline,peaks } from './art.mjs';
import demos from './demos.mjs';
const $=id=>document.getElementById(id);
const svgs={
 cloud:'<path d="M7 18H6a4.5 4.5 0 0 1-.7-8.94A6.6 6.6 0 0 1 18 10a4 4 0 0 1 0 8H7Z"/>',
 down:'<path d="m6 9 6 6 6-6"/>',help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.6 2.5c-1 .6-1.6 1-1.6 2.5m0 3v.1"/>',
 dice:'<g transform="rotate(-15 12 12)"><rect x="4" y="4" width="16" height="16" rx="4"/><path stroke-width="2.8" d="M8.2 8.2h.1m3.7 3.8h.1m3.7 3.8h.1"/></g>',
 wand:'<path d="m3 17 12-12 4 4L7 21zM12 8l4 4M5 3v4M3 5h4m12 10v5m-2.5-2.5h5"/>',
 minus:'<path d="M5 12h14"/>',plus:'<path d="M5 12h14M12 5v14"/>',
 spark:'<path d="M10 3c1.4 6.2 2.8 7.6 9 9-6.2 1.4-7.6 2.8-9 9-1.4-6.2-2.8-7.6-9-9 6.2-1.4 7.6-2.8 9-9ZM19 2v5m-2.5-2.5h5M20 17v4m-2-2h4"/>',
 check:'<path d="m5 12 4 4L19 6"/>',close:'<path d="M6 6l12 12M6 18 18 6"/>',
 repeat:'<path d="m16 2 3.5 3.5L16 9M4 13v-3a4.5 4.5 0 0 1 4.5-4.5h11M8 22l-3.5-3.5L8 15m12-4v3a4.5 4.5 0 0 1-4.5 4.5h-11"/>',
 reuse:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15.5 4.5a2 2 0 0 0-2-2h-8a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
 play:'<path stroke="none" fill="currentColor" d="M5 4Q5 1 7.6 2.5l13.2 8q2.4 1.5 0 3l-13.2 8Q5 23 5 20Z"/>',
 pause:'<g fill="currentColor" stroke="none"><rect x="5" y="3" width="5" height="18" rx="1.5"/><rect x="14" y="3" width="5" height="18" rx="1.5"/></g>',
 next:'<path d="M5 5v14l11-7z" fill="currentColor"/><path d="M19 5v14" stroke-width="3"/>',
 prev:'<path d="M19 5v14L8 12z" fill="currentColor"/><path d="M5 5v14" stroke-width="3"/>',
 dots:'<path d="M12 5v.1M12 12v.1M12 19v.1" stroke-width="3.3"/>',
 load:'<path d="M21 12a9 9 0 1 1-9-9" stroke-width="2.5"/>',
 local:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/>',
 pen:'<path d="m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4"/>'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+svgs[k]+'</svg>';
document.querySelectorAll('i[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const el=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text)a.textContent=text;return a};
const label=(b,v)=>{b.setAttribute('aria-label',v);b.title=v};
const btn=(cls,txt,fn,ico)=>{const b=el('button',cls);b.type='button';b.onclick=fn;if(ico)b.innerHTML=icon(ico);if(txt)b.append(document.createTextNode(txt));return b};
const pressed=(a,v)=>a.setAttribute('aria-pressed',String(v));
const opt=(s)=>{try{return localStorage.getItem('pd-studio:'+s)}catch{return null}};
const put=(s,v)=>{try{localStorage.setItem('pd-studio:'+s,v)}catch{}};
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
let toastTimer;
function notify(msg,fn){
 const a=$('toast');clearTimeout(toastTimer);a.textContent=msg;a.hidden=false;
 if(fn)a.append(btn('','Вернуть',()=>{a.hidden=true;fn()}));toastTimer=setTimeout(()=>a.hidden=true,fn?7800:4100);
}
const box=$('dialog'),content=$('content');
function modal(title){$('modalTitle').textContent=title;content.replaceChildren();if(!box.open)box.showModal()}
function paragraph(text){content.append(el('p','',text))}
function choice(title,key,fn){const b=btn('option',title,()=>{box.close();fn()},key);content.append(b);return b}
$('close').onclick=()=>box.close();
box.onclick=e=>{if(e.target===box){const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()}};
const api='https://pd-studio-wave.netlify.app/api/compose';
const hosted=location.origin==='https://serrybalka.github.io';
let model=opt('model-v2')||'stable';
let local=model==='device'||!hosted,stable=model==='stable';
function showMode(){
 $('modeText').textContent=stable?'Stable Audio 3':local?'PD · Браузер':'PD · Сервер';
 $('mode').querySelector('svg').outerHTML=icon(stable?'spark':local?'local':'cloud');
}
showMode();
function setMode(m){
 model=m;stable=m==='stable';local=m==='device'||!hosted;put('model-v2',m);showMode();durationUI();note();
}
$('mode').onclick=()=>{
 modal('Модель генерации');
 const s=choice('Stable Audio 3 Small Music','spark',()=>setMode('stable'));pressed(s,stable);
 paragraph('Создаёт стереозапись из текста прямо в браузере. Первая загрузка около 700 МБ, затем модель берётся из кеша. Темп и инструменты задают ориентир.');
 const a=choice('PD · На сервере','cloud',()=>setMode('server'));pressed(a,!stable&&!local);a.disabled=!hosted;
 const b=choice('PD · На устройстве','local',()=>setMode('device'));pressed(b,!stable&&local);
 paragraph('Оба режима PD используют прежний лёгкий синтезатор. Для 10 и 30 секунд в режиме «На сервере» текст отправляется в Netlify. Минутные треки создаются на устройстве. После 20 генераций за сутки по UTC или при ошибке PD работает на устройстве.');
 if(ready()&&!busy)choice('Очистить кеш модели','trash',async()=>{try{await clearCache();note();notify('Кеш модели очищен. Треки сохранены.')}catch{notify('Кеш браузера недоступен')}});
 tell(content);
};
$('help').onclick=()=>{
 modal('Как это работает');
 paragraph('Опишите стиль, ритм, настроение и инструменты. Попробуйте «Мягкий дип-хаус, глубокий бас, клавиши и живые ударные, 120 BPM». Ручные настройки имеют приоритет.');
 paragraph('Stable Audio 3 Small Music интерпретирует весь текст. К русскому промпту добавляются английские подсказки. Для точных нюансов попробуйте английский. Хор без слов, стиль и BPM могут отличаться от описания.');
 paragraph('Доступны 10 секунд, 30 секунд и 1 минута. Минутный трек создаётся целиком. Генерация возможна на процессоре и занимает несколько минут. Оставьте вкладку открытой. На телефонах может не хватить памяти. В разделе «Примеры PD» звучит прежний синтезатор.');
 paragraph('Созданные треки хранятся только в этом браузере. Для постоянного хранения скачайте WAV. Результаты не появляются в эфире.');
 tell(content);choice('Понятно','check',()=>{});
};
let seconds=60;
const durations=[...$('length').querySelectorAll('button')];
function durationUI(){
 for(const b of durations)pressed(b,+b.dataset.seconds===seconds);
 const mb=((44+4*seconds*(stable?44100:32000))/1e6).toFixed(1).replace('.',',');
 $('fileSize').textContent=mb+' МБ';
 $('fileSize').title='Размер WAV, стерео';
}
for(const b of durations)b.onclick=()=>{
 seconds=+b.dataset.seconds;
 durationUI();note();
};
durationUI();
let style=-1,bpm=0,energy=-1,voice='auto',idea=0;
const input=$('prompt'),options=()=>({prompt:input.value.trim(),seconds,style,bpm,energy,voice});
const styles=GENRES.map((g,i)=>{
 const b=btn('genre',g,()=>{style=i;sync()});const art=el('canvas');art.setAttribute('aria-hidden','true');jacket(art,i);
 b.prepend(art);b.insertAdjacentHTML('beforeend',icon('check'));$('genres').append(b);return b;
});
function sync(){
 const o=options();let p;try{p=parse(o)}catch{p=parse({...o,prompt:'электронная музыка'})}
 $('counter').textContent=input.value.length+' / 500';$('summary').textContent=p.layers.join(' · ');
 styles.forEach((b,i)=>pressed(b,i===p.style));
 pressed($('automatic'),style===-1);pressed($('autoTempo'),bpm===0);
 if(document.activeElement!==$('tempo')||!$('tempo').value)$('tempo').value=p.bpm;
 $('drive').value=Math.round(p.energy*100);$('drive').style.setProperty('--val',$('drive').value+'%');
 $('autoDrive').textContent=$('drive').value+' %';$('voice').setAttribute('aria-checked',String(p.vocal));
}
function loadOptions(o){
 style=o.style??-1;bpm=o.bpm||0;energy=o.energy??-1;voice=o.voice??'auto';input.value=o.prompt;sync();
}
const ideas=[...demos.map(t=>t.opts),
 {prompt:'Мягкий lo-fi для работы, тёплое электропиано, джазовые аккорды, 84 BPM',seconds:20},
 {prompt:'Минимал-техно для презентации, упругий бас и сухая бочка, без вокала, 128 BPM',seconds:15},
 {prompt:'Энергичный Drum & Bass, быстрые барабаны, мощный саб и яркие синтезаторы, 174 BPM',seconds:10}];
$('idea').onclick=()=>loadOptions(ideas[idea=(idea+1)%ideas.length]);
input.oninput=()=>{sync();if(!busy&&$('feedback').classList.contains('bad'))message('')};
$('automatic').onclick=()=>{style=-1;sync()};
$('autoTempo').onclick=()=>{bpm=0;sync()};
$('autoDrive').onclick=()=>{energy=-1;sync()};
$('tempo').onchange=()=>{bpm=$('tempo').value?clamp(Math.round(+$('tempo').value),60,190):0;if(bpm)$('tempo').value=bpm;sync()};
for(const [id,d] of [['plus',1],['minus',-1]])$(id).onclick=()=>{bpm=clamp(+$('tempo').value+d,60,190);sync()};
$('drive').oninput=()=>{energy=+$('drive').value;sync()};
$('voice').onclick=()=>{voice=$('voice').getAttribute('aria-checked')==='true'?'off':'on';sync()};
sync();
// In the local mode the same engine runs off the UI thread.
function render(o,progress=()=>{}){
 return new Promise((resolve,reject)=>{
  const w=new Worker(new URL('./render.mjs?v=6',import.meta.url),{type:'module'});
  const stop=()=>{w.terminate();clearTimeout(timer)},timer=setTimeout(()=>{stop();reject(Error('timeout'))},90000);
  w.onmessage=({data})=>{if(data.progress){progress(data.progress);return}stop();if(data.error)reject(Error('render'));else resolve(data.buffer)};
  w.onerror=()=>{stop();reject(Error('worker'))};w.postMessage(o);
 });
}
async function request(o){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),26000);
 try{
  const res=await fetch(api,{method:'POST',body:JSON.stringify(o),headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',signal:c.signal,referrerPolicy:'no-referrer'});
  if(!res.ok||!res.headers.get('Content-Type')?.startsWith('audio/wav'))throw Error(String(res.status));
  const arr=await res.arrayBuffer();
  if(arr.byteLength!==44+128000*o.seconds||new DataView(arr).getUint32(0)!==0x52494646)throw Error('WAV');
  return arr;
 }finally{clearTimeout(timer)}
}
const db=new Promise(resolve=>{
 try{
  const q=indexedDB.open('pd-studio-audio',1);
  q.onupgradeneeded=()=>q.result.createObjectStore('tracks',{keyPath:'id'});
  q.onerror=q.onblocked=()=>resolve(null);q.onsuccess=()=>resolve(q.result);
 }catch{resolve(null)}
});
async function save(track,remove=false){
 try{
  const d=await db;if(!d)throw Error();
  await new Promise((ok,fail)=>{const tx=d.transaction('tracks','readwrite');tx.oncomplete=ok;tx.onabort=tx.onerror=fail;
   const s=tx.objectStore('tracks');if(remove)s.delete(track.id);else s.put(track)});
  return true;
 }catch{notify(remove?'Запись не удалена из хранилища':'Память браузера недоступна. Скачайте WAV до закрытия страницы.');return false}
}
async function restore(){
 const d=await db;if(!d)return [];
 return new Promise(resolve=>{const q=d.transaction('tracks').objectStore('tracks').getAll();
  q.onerror=()=>resolve([]);q.onsuccess=()=>resolve(q.result.sort((a,b)=>b.created-a.created))});
}
let mine=[],library=demos,current=null,audioURL='',token=0,active=false,loading=false,previewTime=0;
const player=$('audio'),cache=new Map();
async function fileFor(t){
 if(t.blob)return t.blob;
 if(!cache.has(t.id))cache.set(t.id,render(t.opts).then(ab=>new Blob([ab],{type:'audio/wav'})).catch(e=>{cache.delete(t.id);throw e}));
 return cache.get(t.id);
}
function download(t){
 const fire=blob=>{const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='PD — '+t.name.replace(/[^а-яА-ЯёЁa-zA-Z0-9 _-]/g,'').slice(0,62)+'.wav';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),40000)};
 if(t.blob)fire(t.blob);else{notify('Готовим пример для скачивания…');fileFor(t).then(b=>{fire(b);$('toast').hidden=true}).catch(()=>notify('Не удалось создать WAV'))}
}
function reuse(t){
 loadOptions(t.opts);notify('Промпт и настройки перенесены');
 input.focus({preventScroll:true});if(innerWidth<=880)$('maker').scrollIntoView({block:'start',behavior:'smooth'});
}
function removeTrack(t){
 mine=mine.filter(a=>a.id!==t.id);save(t,true);
 if(library!==demos)library=mine;
 if(current===t){if(!mine.length)library=demos;select(library[0])}else list();
 notify('Трек удалён',()=>{mine.unshift(t);save(t);library=mine;select(t)});
}
function more(t){
 modal(t.name);paragraph(t.opts.prompt);const p=parse(t.opts);
 paragraph([GENRES[p.style],p.bpm+' BPM',p.seconds+' с',t.demo?'Пример PD':t.engine==='stable'?'Stable Audio 3 Small Music':t.device?'PD · Браузер':'PD · Сервер'].join(' · '));
 if(t.engine==='stable'){
  paragraph('Подсказка модели');paragraph(t.translated);
  paragraph('WAV · 44,1 кГц · '+(t.stats.stereo?'стерео':'2 канала')+' · '+t.stats.steps+' шагов · '+t.stats.wall+' с обработки · пик '+t.stats.peak+' дБFS · RMS '+t.stats.rms+' дБFS');
 }
 choice('Использовать промпт','reuse',()=>reuse(t));
 choice('Скачать WAV','download',()=>download(t));
 if(!t.demo){
  choice('Переименовать','pen',()=>{
   modal('Название трека');const field=el('input');field.id='rename';label(field,'Название трека');field.maxLength=55;field.value=t.name;content.append(field);
   const submit=choice('Сохранить','check',()=>{if(!field.value.trim())return;t.name=field.value.trim();if(t===current)$('song').textContent=t.name;list();save(t)});
   field.oninput=()=>submit.disabled=!field.value.trim();field.onkeydown=e=>{if(e.key==='Enter')submit.click()};field.select();
  });
  choice('Удалить трек','trash',()=>removeTrack(t)).classList.add('danger');
 }
}
function list(){
 const root=$('playlist'),prev=root.scrollTop;root.replaceChildren();
 $('amount').textContent=mine.length;
 pressed($('mine'),library!==demos);pressed($('examples'),library===demos);
 if(!library.length){const empty=el('div','blank');empty.append(el('strong','','Пока нет треков'),el('span','','Опишите музыку и нажмите «Создать трек»'));root.append(empty)}
 for(const t of library){
  const m=parse(t.opts),row=el('div','track'+(t===current?' current':''));
  const b=btn('trackMain','',()=>t===current?toggle():select(t,true));label(b,'Слушать «'+t.name+'»');
  const pic=el('div','pic'),art=el('canvas'),cover=el('i');jacket(art,m.style,t.opts.seed);cover.innerHTML=icon(t===current&&active?'pause':'play');pic.append(art,cover);
  const title=el('span','details');title.append(el('span','name',t.name),el('span','sub',GENRES[m.style]+' · '+m.bpm+' BPM'));
  b.append(pic,title,el('span','duration',time(t.opts.seconds)));
  const wav=btn('save','',()=>download(t),'download'),menu=btn('menu','',()=>more(t),'dots');
  label(wav,'Скачать «'+t.name+'» в WAV');label(menu,'Настройки «'+t.name+'»');
  row.append(b,wav,menu);root.append(row);
 }
 root.scrollTop=prev;
}
function controls(){
 active=!player.paused&&!player.ended;
 $('play').innerHTML=icon(loading?'load':active?'pause':'play');
 $('play').classList.toggle('busy',loading);$('play').disabled=loading;
 label($('play'),loading?'Подготовка звука':active?'Пауза':'Воспроизвести');
 const item=document.querySelector('.current .pic i');if(item)item.innerHTML=icon(active?'pause':'play');
}
function progress(){
 const s=current.opts.seconds,t=audioURL?player.currentTime:previewTime,p=clamp((t||0)/s);
 $('seek').value=p;$('elapsed').textContent=time(p*s);timeline($('wave'),current.peaks,p);
}
let lastArt=0,raf;
function draw(stamp=0){
 if(!current)return;
 if(!stamp||stamp-lastArt>=39){
  lastArt=stamp;const t=audioURL?player.currentTime:previewTime;
  const power=current.peaks[Math.min(159,Math.floor(t/current.opts.seconds*160))]*.01;
  illustration($('art'),current.details.style,current.opts.seed,t,active?power:0);progress();
 }
 if(active&&!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches){cancelAnimationFrame(raf);raf=requestAnimationFrame(draw)}
}
function select(t,start=false){
 token++;loading=false;player.pause();player.removeAttribute('src');player.load();if(audioURL)URL.revokeObjectURL(audioURL);
 audioURL='';previewTime=0;current=t;t.details=parse(t.opts);
 $('song').textContent=t.name;$('total').textContent=time(t.opts.seconds);
 $('info').textContent=GENRES[t.details.style]+' · '+t.details.bpm+' BPM';
 $('kind').textContent=t.demo?'Пример PD':t.engine==='stable'?'Stable Audio 3':t.device?'PD · Браузер':'PD · Сервер';
 $('format').textContent='WAV · Стерео · '+(t.engine==='stable'?'44,1':'32')+' кГц';
 list();controls();draw();if(start)toggle();
}
async function toggle(){
 if(loading||!current)return;
 if(!player.paused){player.pause();return}
 const q=++token;
 try{
  if(!audioURL){
   loading=true;controls();const blob=await fileFor(current);if(q!==token)return;
   audioURL=URL.createObjectURL(blob);player.src=audioURL;if(previewTime)player.currentTime=previewTime;
  }
  if(player.ended||player.currentTime>=current.opts.seconds-.01)player.currentTime=0;
  await player.play();
 }catch(e){if(q===token)notify(e.name==='NotAllowedError'?'Нажмите воспроизведение ещё раз':'Не удалось воспроизвести трек')}
 finally{if(q===token){loading=false;controls();draw()}}
}
function skip(d,auto=true){
 const set=current.demo?demos:mine,idx=set.indexOf(current);
 if(set.length&&(!auto||idx+d<set.length)){library=set;select(set[(idx+d+set.length)%set.length],true);const root=$('playlist'),row=root.querySelector('.current');
  if(row){
   const bounds=root.getBoundingClientRect(),item=row.getBoundingClientRect();
   if(item.top<bounds.top)root.scrollTop+=item.top-bounds.top;
   else if(item.bottom>bounds.bottom)root.scrollTop+=item.bottom-bounds.bottom;
  }
 }
}
$('play').onclick=toggle;$('prev').onclick=()=>skip(-1,false);$('next').onclick=()=>skip(1,false);
$('cycle').onclick=()=>{player.loop=!player.loop;pressed($('cycle'),player.loop)};
$('reuse').onclick=()=>reuse(current);$('download').onclick=()=>download(current);
$('seek').oninput=()=>{previewTime=+$('seek').value*current.opts.seconds;if(audioURL)player.currentTime=previewTime;draw()};
$('examples').onclick=()=>{library=demos;list();$('playlist').scrollTop=0};
$('mine').onclick=()=>{library=mine;list();$('playlist').scrollTop=0};
player.onplaying=player.onpause=()=>{controls();draw()};player.ontimeupdate=()=>{if(current)progress()};
player.onended=()=>{controls();draw();skip(1)};
document.addEventListener('visibilitychange',()=>draw());window.addEventListener('resize',()=>draw());
const nameSets=[
 ['Солнечная линия','Глубже','Тёплый бетон','Ритм города','Смена полос'],
 ['Ночной маршрут','Сигнал из будущего','После заката','Неоновая трасса','Дальний свет'],
 ['Внутри контура','Плотность','Чёрный хром','Модуль','Напряжение'],
 ['Облака','Лёгкое касание','На орбите','Воздушный слой','Равновесие'],
 ['На подоконнике','За чашкой кофе','Без спешки','Утренний свет','На повторе'],
 ['На скорости','Поток','Невидимый старт','Высокий пульс','Ускорение']
];
function nameFor(o){
 const pool=nameSets[parse(o).style],first=pool[o.seed%pool.length];let name=first,i=2;
 while(mine.some(t=>t.name===name))name=first+' '+i++;return name;
}
function message(text,error=false){$('why').hidden=true;$('feedback').classList.toggle('bad',error);$('feedback').textContent=text}
function note(){
 if(stable)message(ready()?(seconds===60?'Stable Audio 3 · Генерация займёт несколько минут':'Stable Audio 3 · Генерация на устройстве'):'На устройстве · Первая загрузка около 700 МБ');
 else message(!local&&seconds===60?'Минутные треки PD создаются на устройстве':'PD · Треки сохраняются в этом браузере');
}
let busy=false;
$('maker').onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 const o={...options(),seed:seed()};let device=local||o.seconds>30,fallback='';
 try{parse(o)}catch{message('Добавьте описание и оставьте хотя бы один инструмент.',true);input.focus();return}
 const useAI=stable;
 if(useAI&&!await confirmFirst(o,{modal,paragraph,choice,content,box}))return;
 busy=true;for(const b of durations)b.disabled=true;$('mode').disabled=true;$('make').disabled=true;$('make').classList.add('busy');$('make').innerHTML=icon('load')+'<span>Создаём трек…</span>';
 try{
  let data,additional={};
  if(useAI){
   const result=await runStudio(o,message);
   data=result.buffer;device=true;
   additional={engine:'stable',stats:result.stats,translated:result.prompt};
  }else if(!device){
   message('Генерация на сервере · '+seconds+' с музыки');
   try{data=await request(o)}
   catch(err){device=true;fallback=err.message==='429'?'Достигнут лимит сервера':'Сервер недоступен'}
  }
  if(!useAI&&device){
   message('Генерация на устройстве');
   data=await render(o,n=>message('Генерация на устройстве · '+Math.round(n*100)+' %'));
  }
  const created=Date.now();
  const t={id:created+'-'+o.seed,name:nameFor(o),...additional,created,device,opts:o,peaks:peaks(data),blob:new Blob([data],{type:'audio/wav'})};
  mine.unshift(t);library=mine;select(t);$('playlist').scrollTop=0;
  if(innerWidth<=880)document.querySelector('.library').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
  if(useAI)message('Готово · Stable Audio 3 · WAV, '+o.seconds+' с · 44,1 кГц');
  else message(fallback?fallback+'. Трек создан на устройстве.':'Готово · '+(device?'На устройстве':'С сервера')+' · WAV, '+o.seconds+' с');
  await save(t);
 }catch(err){
  if(err.name==='AbortError')message('Отменено. Загруженные части модели остались в кеше.');
  else if(useAI){
   const network=/HTTP|fetch|network|load failed|aborted/i.test(err.message);
   message(network?'Не удалось загрузить модель. Проверьте соединение и повторите.':'Не удалось создать трек в Stable Audio 3.',true);
   $('why').hidden=false;
   $('why').onclick=()=>{modal('Подробности ошибки');paragraph(err.message);if(err.detail)paragraph(err.detail);
    paragraph('Повторная попытка использует загруженные части. Для лёгкого режима выберите PD вверху страницы.');};
  }else message('Не удалось собрать звук. Попробуйте ещё раз в обновлённом браузере.',true);
 }
 finally{busy=false;for(const b of durations)b.disabled=false;$('mode').disabled=false;$('make').disabled=false;$('make').classList.remove('busy');$('make').innerHTML=icon('spark')+'<span>Создать трек</span>'}
};
input.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')$('maker').requestSubmit()};
note();select(demos[0]);
restore().then(tracks=>{if(tracks.length&&!mine.length){mine=tracks;if(current===demos[0]&&!active&&!loading){library=mine;select(mine[0])}else list()}}).catch(()=>notify('Не удалось открыть сохранённые треки'));
