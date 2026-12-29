import {cacheName,repo,revision,normal,pcm,promptFor,rate,schedule} from './stable-core.mjs?v=6';
import {decodeStereo} from './decode.mjs?v=6';

const root=repo+'/resolve/'+revision+'/';
const base='https://cdn.jsdelivr.net/npm/';
const ortpath=base+'onnxruntime-web@1.26.0/dist/';
const tokenizerURL=base+'@huggingface/tokenizers@0.1.3/dist/tokenizers.mjs';
let ort,cache,stage='',cached=true,net=0,shown=0,operation='';
const counters=new Map();
const show=(text,percent)=>{stage=text;shown=percent;postMessage({stage,percent,net})};
const shapes=[];
const typed={int64:BigInt64Array,int32:Int32Array,uint8:Uint8Array,bool:Uint8Array,float32:Float32Array};
function progress(){
 const mb=Math.floor([...counters.values()].reduce((a,b)=>a+b,0)/1e6);
 show('Файлы модели · '+mb+' из ~683 МБ',Math.min(49,2+Math.floor(mb*47/683)));
}
const checksums={
 "onnx/number_conditioner.onnx": "959b835bca06d6224ff67d13a374adcbb322b85f644ddb1b671618483d4399fc",
 "onnx/text_encoder_q4_chunk_1.data": "f625dbba3a64be52803dc1e0271a19b72c3faee9098d7f1c538f1d79ce44b048",
 "onnx/text_encoder_q4.onnx": "8677dd1e78cb0d587323c71228c3cb5cc5665ae859a5a016b3d4d35d9b4c2c00",
 "onnx/text_encoder_q4_chunk_0.data": "e0ba3442706d7c667737588bdde18f5ea93c586a7f2b9b5e93cb7aab66fb7a84",
 "onnx/text_encoder_q4_chunk_2.data": "c201c674073d2d50e0be25813634be7fd80f9d0665de383568e4297c99b482b1",
 "onnx/dit_q4_chunk_0.data": "820a926d7fe530b57858e1f28514e4f73f4b8adace4ea86150af1474ba17e2c4",
 "onnx/dit_q4_chunk_1.data": "aef2ba5b21b2b075aa4deddd220bdaf3ec62c5d5ec1e0442e289daab8cfc02d8",
 "onnx/dit_q4_chunk_2.data": "7b18d3acd769c1b071768a4da71f9ade71d75ad1ec49cb043ac899867525b06f",
 "onnx/decoder_q4.onnx": "c096325b7909ec84ada0b403f66e05c10745799f8ae5daee1f2739d6ff9fccaf",
 "onnx/decoder_q4_chunk_0.data": "d30ef4db0559ac0cb01d1c92816c6a8fceeb5736194636b3dd8aff2a2c7d2e92",
 "onnx/dit_q4_chunk_3.data": "4357e4c777f9f90d7e35e805471b7964e7f220716cab92a0c55d1c300f65c622"
};
const blockSize=4194304;
const sizes=[96468992,99614720,99614720,84451328,98304000,99418112,14811136,44894208];
function lengthOf(path){
 const m=path.match(/(dit|text_encoder|decoder)_q4_chunk_(\d)\.data$/);
 return m?sizes[({dit:0,text_encoder:4,decoder:7})[m[1]]+Number(m[2])]:0;
}
async function valid(path,ab,min,max){
 if(ab.byteLength<min||ab.byteLength>max)return false;
 const sum=checksums[path];if(!sum)return true;
 const hash=await crypto.subtle.digest('SHA-256',ab);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')===sum;
}
async function file(path,min,max){
 operation=path;
 const url=root+path,exact=lengthOf(path),part=i=>url+'?part='+i;
 let offset=0,bytes,idx=0;
 const r=await cache?.match(url).catch(()=>null);
 if(r){
  const b=await r.arrayBuffer();
  if(await valid(path,b,min,max)){counters.set(path,b.byteLength);progress();return b}
  await cache.delete(url).catch(()=>{});
 }
 if(exact&&cache){
  bytes=new Uint8Array(exact);
  while(offset+blockSize<exact){
   const b=await cache.match(part(idx)).catch(()=>null);
   if(!b)break;
   const buf=await b.arrayBuffer();
   if(buf.byteLength!==blockSize)break;
   bytes.set(new Uint8Array(buf),offset);idx++;offset+=blockSize;
  }
  counters.set(path,offset);progress();
 }
 const clearParts=async()=>{if(cache)while(idx>0)await cache.delete(part(--idx)).catch(()=>{})};
 const controller=new AbortController();
 let timer;
 const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(),300000)};
 reset();
 try{
  const headers=offset?{Range:'bytes='+offset+'-'}:{};
  const res=await fetch(url,{headers,signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!res.ok||!res.body)throw Object.assign(Error('HTTP '+res.status),{status:res.status});
  if(offset&&res.status!==206){offset=0}
  const rd=res.body.getReader(),pieces=[];let n=offset,last=0;
  while(true){
   const {done,value}=await rd.read();if(done)break;
   reset();
   if(n+value.byteLength>(exact||max)){controller.abort();throw Error('Размер файла превышен')}
   if(bytes)bytes.set(value,n);else pieces.push(value);
   n+=value.byteLength;net+=value.byteLength;counters.set(path,n);
   if(bytes&&cache&&cached&&n>=(idx+1)*blockSize&&n<exact){
    const piece=bytes.slice(idx*blockSize,(idx+1)*blockSize);
    try{await cache.put(part(idx),new Response(piece));idx++}catch{cached=false}
   }
   if(performance.now()-last>250){progress();last=performance.now()}
  }
  clearTimeout(timer);
  if(n<min||exact&&n!==exact)throw Error('Неполный файл ('+n+' байт)');
  const buf=bytes?bytes.buffer:await new Blob(pieces).arrayBuffer();pieces.length=0;
  if(!await valid(path,buf,min,max)){await clearParts();throw Error('Файл модели повреждён')}
  if(cache)try{await cache.put(url,new Response(buf));await clearParts()}catch{cached=false}
  progress();return buf;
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
 // Fetch the largest parts first so that short transfers can fill spare slots.
 const queue=[0,1,2,13,6,11,7,8,9,4,3,10,12,5].map(i=>spec[i]);
 const failures=[];
 let next=0;
 async function lane(){
  while(next<spec.length){
   const [path,min,max]=queue[next++];
   for(let attempt=0;attempt<4;attempt++){
    try{
     const b=await file(path,Math.round(min*1e6),Math.ceil(max*1e6));data.set(path,b);
     break;
    }catch(e){
     if(attempt===3||e.status&&e.status>=400&&e.status<500){
      failures.push(path+': '+e.message);break;
     }
     show('Возобновляем загрузку · попытка '+(attempt+2),shown);
     await new Promise(resolve=>setTimeout(resolve,3000*2**attempt));
    }
   }
  }
 }
 await Promise.all(Array.from({length:4},()=>lane()));
 if(failures.length){operation='Загрузка';throw Error(failures.join(' · '))}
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
 const out=await decodeStereo(samples,T,
  (part,n)=>run(dec,m=>input(m,part,[1,256,n]),2*n*4096),
  (i,n)=>show('Декодируем стереозвук · '+i+' из '+n,91+Math.floor(7*(i-1)/n))
 );
 show('Собираем WAV',98);operation='WAV';
 const {buffer,stats}=pcm(out,o.seconds);await dec.release();
 postMessage({buffer,stats:{...stats,wall:Math.round((performance.now()-start)/1000),cached,net,steps:8},prompt},[buffer]);
}
self.onmessage=({data:o})=>main(o).catch(err=>{
 const reason=String(err.message||err).replace(/https?:\/\/[^\s]+/g,'[URL]').slice(0,430);
 postMessage({error:operation+' · '+reason,detail:shapes.join('\n'),percent:shown});
});
