import {cacheName,repo,revision,normal,pcm,promptFor,rate,schedule} from './stable-core.mjs';

const root=repo+'/resolve/'+revision+'/';
const base='https://cdn.jsdelivr.net/npm/';
const ortpath=base+'onnxruntime-web@1.26.0/dist/';
const tokenizerURL=base+'@huggingface/tokenizers@0.1.3/dist/tokenizers.mjs';
let ort,cache,stage='',cached=true,modelBytes=0,net=0,shown=0,operation='';
const show=(text,percent)=>{stage=text;shown=percent;postMessage({stage,percent,net})};
const shapes=[];
const typed={int64:BigInt64Array,int32:Int32Array,uint8:Uint8Array,bool:Uint8Array,float32:Float32Array};
function progress(){
 const mb=Math.floor(modelBytes/1e6);
 show('Файлы модели · '+mb+' из ~683 МБ',Math.min(49,2+Math.floor(mb*47/683)));
}
async function file(path,min,max,bytes=true){
 operation=path;
 const url=root+path;
 let r=await cache?.match(url).catch(()=>null);
 if(r){
  const b=await r.arrayBuffer();
  if(b.byteLength>=min&&b.byteLength<=max){modelBytes+=b.byteLength;progress();return b}
  await cache.delete(url).catch(()=>{});
 }
 const controller=new AbortController();
 let timer;
 const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(),90000)};
 reset();
 try{
  r=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok||!r.body)throw Error('HTTP '+r.status);
  const rd=r.body.getReader(),pieces=[];let n=0,last=0;
  while(true){
   const {done,value}=await rd.read();if(done)break;
   reset();pieces.push(value);n+=value.byteLength;net+=value.byteLength;modelBytes+=value.byteLength;
   if(n>max){controller.abort();throw Error('Размер файла превышен')}
   if(performance.now()-last>250){progress();last=performance.now()}
  }
  clearTimeout(timer);
  if(n<min)throw Error('Неполный файл ('+n+' байт)');
  const blob=new Blob(pieces);pieces.length=0;
  if(cache)try{await cache.put(url,new Response(blob))}catch{cached=false}
  progress();return await blob.arrayBuffer();
 }finally{clearTimeout(timer)}
}
const spec=[
 ['tokenizer/tokenizer.json',30,38],['onnx/number_conditioner.onnx',.75,.9],
 ['onnx/text_encoder_q4.onnx',2,2.5],['onnx/text_encoder_q4_chunk_0.data',97,100],['onnx/text_encoder_q4_chunk_1.data',98,101],
 ['onnx/text_encoder_q4_chunk_2.data',14,16],['onnx/dit_q4.onnx',5,7],['onnx/dit_q4_chunk_0.data',95,98],
 ['onnx/dit_q4_chunk_1.data',98,101],['onnx/dit_q4_chunk_2.data',98,101],['onnx/dit_q4_chunk_3.data',83,86],
 ['onnx/decoder_q4.onnx',1,2],['onnx/decoder_q4_chunk_0.data',44,46],
 ['tokenizer/tokenizer_config.json',.0001,.01]
];
const data=new Map();
async function prepare(){
 show('Запускаем ONNX Runtime',1);operation='ONNX Runtime';
 try{cache=await caches.open(cacheName)}catch{cached=false}
 ort=await import(ortpath+'ort.wasm.bundle.min.mjs');
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=ortpath;ort.env.logLevel='error';
 operation='Токенизатор';
 const {Tokenizer}=await import(tokenizerURL);
 let next=0;
 async function lane(){
  while(next<spec.length){
   const [path,min,max]=spec[next++];
   try{const b=await file(path,Math.round(min*1e6),Math.ceil(max*1e6));data.set(path,b)}
   catch(e){throw Error(path+': '+e.message)}
  }
 }
 await Promise.all([lane(),lane()]);
 operation='Подготовка текста';show(operation,50);
 const json=name=>{const key='tokenizer/'+name+'.json',buf=data.get(key);data.delete(key);return JSON.parse(new TextDecoder().decode(buf))};
 return new Tokenizer(json('tokenizer'),json('tokenizer_config'));
}
async function graph(name){
 operation=name;
 const take=key=>{const path='onnx/'+key,bytes=new Uint8Array(data.get(path));data.delete(path);return bytes};
 const externalData=[];
 for(let i=0;;i++){
  const path=name+'_chunk_'+i+'.data';
  if(!data.has('onnx/'+path))break;
  externalData.push({path,data:take(path)});
 }
 const session=await ort.InferenceSession.create(take(name+'.onnx'),{
  executionProviders:['wasm'],externalData,graphOptimizationLevel:'all',
  enableCpuMemArena:false,enableMemPattern:false
 });
 shapes.push(name+': '+session.inputMetadata.map(m=>m.name+' '+m.type+'['+m.shape.join(',')+']').join('; '));
 return session;
}
function input(m,src,dims){
 const type=m.type||'float32',Ctor=typed[type];
 if(!Ctor)throw Error('Неподдерживаемый тип '+type);
 const size=dims.reduce((a,b)=>a*b,1);
 let a;
 if(typeof src==='number')a=new Ctor(size).fill(type==='int64'?BigInt(src):src);
 else a=src instanceof Ctor?src:type==='int64'?BigInt64Array.from(src,BigInt):Ctor.from(src);
 if(a.length!==size)throw Error('Размер входа '+m.name+': '+a.length+' / '+size);
 return new ort.Tensor(type,a,dims);
}
async function run(session,make,expected){
 const feed={};
 for(const m of session.inputMetadata)feed[m.name]=make(m,m.name.toLowerCase(),m.shape);
 const out=Object.values(await session.run(feed));
 const chosen=out.find(t=>t.data.length===expected)||out[0];
 for(const t of out)if(t!==chosen)t.dispose();
 if(!chosen||expected&&chosen.data.length!==expected)throw Error('Размер выхода '+chosen?.dims+' / '+expected);
 return chosen;
}
const scalar=(m,n)=>input(m,n,m.shape.map(()=>1));
async function conditioning(tokenizer,prompt,seconds){
 const encoded=tokenizer.encode(prompt),ids=new Int32Array(256),mask=new Int32Array(256);
 if(!encoded?.ids?.length)throw Error('Нет токенов');
 ids.set(encoded.ids.slice(0,256));mask.fill(1,0,Math.min(encoded.ids.length,256));
 const c=new Float32Array(257*768);
 show('Анализируем промпт',52);
 const enc=await graph('text_encoder_q4');
 const hidden=await run(enc,(m,k)=>input(m,k.includes('mask')?mask:ids,[1,256]),256*768);
 c.set(hidden.data);hidden.dispose();await enc.release();
 const len=await graph('number_conditioner');
 const secondsEmbed=await run(len,m=>scalar(m,seconds),768);
 c.set(secondsEmbed.data,256*768);secondsEmbed.dispose();await len.release();
 return c;
}
async function sample(c,o,T){
 show('Готовим генерацию',56);
 const dit=await graph('dit_q4'),rand=normal(o.seed),steps=schedule(8);
 const x=Float32Array.from({length:256*T},()=>rand());
 const local=new Float32Array(257*T),global=c.slice(256*768);
 for(let i=0;i<8;i++){
  show('Создаём музыку · шаг '+(i+1)+' из 8',58+4*i);
  const t=steps[i],tn=steps[i+1];
  const result=await run(dit,(m,k,d)=>{
   if(k.includes('mask'))return input(m,1,[1,k.includes('cross')?257:T]);
   if(k.includes('global')||d.length===2&&d.at(-1)===768)return input(m,global,d.length===3?[1,1,768]:[1,768]);
   if(k.includes('cross')||d.length===3&&d.at(-1)===768)return input(m,c,[1,257,768]);
   if(k.includes('local')||d[1]===257)return input(m,local,[1,257,T]);
   if(k==='t'||k.includes('time')||k.includes('sigma')||d.length<=1)return scalar(m,t);
   return input(m,x,[1,256,T]);
  },x.length);
  const v=result.data;
  for(let j=0;j<x.length;j++)x[j]=(1-tn)*(x[j]-t*v[j])+(tn?tn*rand():0);
  result.dispose();if(!Number.isFinite(x[0]))throw Error('Ошибка при синтезе звука');
 }
 await dit.release();
 return x;
}
async function main(o){
 const start=performance.now(),prompt=promptFor(o),T=Math.ceil((o.seconds+6)*rate/8192)*2;
 const c=await conditioning(await prepare(),prompt,o.seconds);
 const samples=await sample(c,o,T);
 show('Декодируем стереозвук',92);
 const dec=await graph('decoder_q4');
 const out=await run(dec,m=>input(m,samples,[1,256,T]),null);
 show('Собираем WAV',98);operation='WAV';
 const {buffer,stats}=pcm(out,o.seconds);out.dispose();await dec.release();
 postMessage({buffer,stats:{...stats,wall:Math.round((performance.now()-start)/1000),cached,net,steps:8},prompt},[buffer]);
}
self.onmessage=({data:o})=>main(o).catch(err=>{
 const reason=String(err.message||err).replace(/https?:\/\/[^\s]+/g,'[URL]').slice(0,430);
 postMessage({error:operation+' · '+reason,detail:shapes.join('\n'),percent:shown});
});
