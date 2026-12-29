import {cacheName,repo,revision,promptFor} from './stable-core.mjs?v=6';
const $=s=>document.getElementById(s);
let cancel,clock;
export function tell(container){
 const links=document.createElement('p');links.className='licenses';
 for(const [text,href] of [
  ['Stability AI',repo+'/blob/'+revision+'/LICENSE.md'],['Gemma',repo+'/blob/'+revision+'/LICENSE_GEMMA.md'],
  ['Правила использования','https://ai.google.dev/gemma/prohibited_use_policy'],['Об авторах','./NOTICE.txt']
 ]){
  const a=document.createElement('a');a.textContent=text;a.href=href;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
 }
 container.append(links);
}
export function ready(){
 try{return localStorage.getItem('pd-studio:allowed')===revision}catch{return false}
}
export function confirmFirst(o,{modal,paragraph,choice,content,box}){
 if(ready())return true;
 modal('Stable Audio 3 Small Music');
 paragraph('Первая загрузка с Hugging Face и jsDelivr — около 700 МБ. Рекомендуем компьютер и Wi-Fi. Создание трека может занять несколько минут.');
 paragraph('Промпт обрабатывается в этом браузере. Загруженные части модели сохраняются в кеше, пока хватает места. Отменить можно в любой момент.');
 paragraph('Промпт модели');const p=document.createElement('p');p.className='translated';p.textContent=promptFor(o);content.append(p);
 paragraph('Для тестирования. При использовании модели действуют условия Stability AI и Gemma, включая ограничения на использование.');
 tell(content);
 return new Promise(resolve=>{
  function close(){resolve(false)}
  box.addEventListener('close',close,{once:true});
  const b=choice('Загрузить и создать трек','download',()=>{
   box.removeEventListener('close',close);
   try{localStorage.setItem('pd-studio:allowed',revision)}catch{}
   resolve(true);
  });b.classList.add('go');
 });
}
export async function clearCache(){
 if(cancel)return;
 await caches.delete(cacheName);
 try{localStorage.removeItem('pd-studio:allowed')}catch{}
}
function seconds(t){return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
export function runStudio(o,report){
 return new Promise((resolve,reject)=>{
  const w=new Worker(new URL('./stable-worker.mjs?v=6',import.meta.url),{type:'module'});
  $('meter').hidden=false;
  const start=Date.now();
  function elapsed(){$('elapsedJob').textContent=seconds(Math.floor((Date.now()-start)/1000))}
  elapsed();clock=setInterval(elapsed,1000);
  function cleanup(){w.terminate();clearInterval(clock);cancel=null;$('meter').hidden=true;$('stop').onclick=null}
  function fail(e){cleanup();reject(e)}
  cancel=()=>fail(new DOMException('Отменено','AbortError'));
  $('stop').onclick=cancel;
  $('bar').value=0;
  w.onerror=e=>fail(Error(e.message||'Обновите страницу и проверьте доступную память браузера'));
  w.onmessage=({data})=>{
   if(data.error){fail(Object.assign(Error(data.error),{detail:data.detail}));return}
   if(data.buffer){cleanup();resolve(data);return}
   $('bar').value=data.percent;
   report(data.stage);
  };
  report('Запускаем Stable Audio');w.postMessage(o);
 });
}
