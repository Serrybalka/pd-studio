import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {generate,SR} from '../docs/audio.mjs';
import {parse,GENRES} from '../docs/model.mjs';
import {handle} from '../server/studio.mjs';
function memory(){
 let row=null;
 return {async getWithMetadata(){return structuredClone(row)},async setJSON(key,data,guard){
  const modified=row?guard.onlyIfMatch===row.etag:guard.onlyIfNew;
  if(modified)row={data,etag:String(data.count)};
  return {modified};
 }};
}
const body={prompt:'Ночной синтвейв, 112 bpm, с мягкими клавишами, без ударных',seconds:10,seed:121};
test('Prompt conditioning and explicit settings',()=>{
 const m=parse(body);assert.equal(m.style,1);assert.equal(m.bpm,112);assert(!m.drums);assert.equal(m.timbre,'keys');
 assert.equal(parse({prompt:'воздушный эмбиент с хором'}).vocal,true);
 assert.equal(parse({prompt:'драм-н-бейс без вокала'}).vocal,false);
 assert.equal(parse({...body,bpm:133}).bpm,133);
 assert.throws(()=>parse({...body,prompt:' '}));assert.throws(()=>parse({...body,seconds:3600}));
});
test('Stereo signal, safe peaks and musical variation',()=>{
 let prev;
 for(let style=0;style<GENRES.length;style++){
  const options={prompt:'электронная музыка',style,seconds:[10,15,20,30,10,15][style],seed:121};
  const ab=generate(options),v=Buffer.from(ab);
  assert.equal(v.byteLength,44+SR*options.seconds*4);assert.equal(v.readUInt16LE(22),2);
  assert.equal(v.toString('ascii',0,4),'RIFF');assert.equal(v.toString('ascii',8,12),'WAVE');
  let power=0,stereo=0,peak=0;for(let i=44;i<v.length;i+=4){
   const l=v.readInt16LE(i),r=v.readInt16LE(i+2);power+=l*l+r*r;stereo+=Math.abs(l-r);peak=Math.max(peak,Math.abs(l),Math.abs(r))
  }
  assert(power/(v.length/2)>1e5&&stereo>0&&peak<32767);assert(!prev||!prev.equals(v.subarray(0,160000)));
  prev=v.subarray(0,160000);
 }
});
test('Browser request over HTTP, JSON, CORS, binary WAV, local fallback parity and budget',async t=>{
 const store=memory();
 const server=createServer(async(req,res)=>{
  const raw=[];for await(const chunk of req)raw.push(chunk);
  const request=new Request('http://localhost/api/compose',{method:req.method,headers:req.headers,body:Buffer.concat(raw)});
  const reply=await handle(request,()=>store);res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(Buffer.from(await reply.arrayBuffer()));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port+'/api/compose',origin='https://serrybalka.github.io';
 const send=(o=body,method='POST',site=origin)=>fetch(url,{method,headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(o)});
 assert.equal((await send(body,'OPTIONS')).status,204);
 assert.equal((await send(body,'POST','https://invalid.example')).status,403);
 assert.equal((await send({...body,seconds:300})).status,400);
 const r=await send();assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),origin);
 assert.equal(r.headers.get('content-type'),'audio/wav');
 const audio=Buffer.from(await r.arrayBuffer());assert(audio.equals(Buffer.from(generate(body))));
 assert(!audio.equals(Buffer.from(generate({...body,seed:122}))));
 const row=await store.getWithMetadata();assert.deepEqual(Object.keys(row.data),['day','count']);
 await store.setJSON('renders',{day:row.data.day,count:20},{onlyIfMatch:row.etag});
 assert.equal((await send()).status,429);
});
