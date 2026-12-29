import test from 'node:test';
import assert from 'node:assert/strict';
import {pcm,schedule,normal,rate,promptFor} from '../docs/stable-core.mjs';
test('SA3 prompt keeps free text, style and energy',()=>{
 const prompt='Атмосферный дип-хаус, глубокий бас, мягкие клавиши и живые ударные, 122 BPM';
 const a=promptFor({prompt,bpm:125});
 assert.match(a,/125 BPM/);assert.doesNotMatch(a,/122 BPM/);assert.match(a,/electric piano/);assert.match(a,/Deep House/);
 assert.match(promptFor({prompt:'Ambient without drums, soft summer rain'}),/soft summer rain/);
 assert.match(promptFor({prompt:'Мягкий эмбиент без бита с хором'}),/choir.*beatless/);
});
test('8-step flow noise schedule, deterministic variance',()=>{
 const s=schedule();assert.equal(s.length,9);assert.equal(s[0],1);assert.equal(s[8],0);
 assert(s.slice(1).every((v,i)=>v<s[i]));
 const a=normal(152),b=normal(152);let sum=0;
 for(let i=0;i<5000;i++){const value=a();assert.equal(value,b());sum+=value*value}
 assert(Math.abs(sum/5000-1)<.1);
});
test('SA3 wave packing, clipping, channel stride, silence and NaN rejection',()=>{
 const samples=2*rate;const data=new Float32Array(samples*2);
 const signal={data,dims:[1,2,samples]};
 assert.throws(()=>pcm(signal,1));
 data.fill(.05,0,samples);data.fill(-.05,samples);
 const {buffer,stats}=pcm(signal,1);
 const v=Buffer.from(buffer);
 assert.equal(v.readUInt32LE(24),44100);assert.equal(v.readUInt16LE(22),2);
 assert.equal(v.byteLength,rate*4+44);assert(stats.stereo);
 assert(v.readInt16LE(4044)>0&&v.readInt16LE(4046)<0);
 assert.equal(v.readInt16LE(v.length-2),0);
 data[420]=NaN;assert.throws(()=>pcm(signal,1));
});

import {decodeStereo} from '../docs/decode.mjs';
import {generate} from '../docs/audio.mjs';
import {handle} from '../server/studio.mjs';
test('SA3 long form generation keeps the timeline continuous through overlapping windows',async()=>{
 for(const seconds of [10,30,60]){
  const T=2*Math.ceil((seconds+6)*rate/8192),latent=new Float32Array(T*256);
  assert.match(promptFor({prompt:'мягкий дип-хаус',seconds}),/Deep House/);
  for(let k=0;k<256;k++)for(let j=0;j<T;j++)latent[k*T+j]=k*T+j;
  let pieces=0,released=0;
  const result=await decodeStereo(latent,T,async(x,n)=>{
   pieces++;
   assert(n<=174&&n%2===0);
   assert.equal(x[255*n+n-1],255*T+x[0]+n-1);
   const length=n*4096,samples=new Float32Array(length*2);
   for(let j=0;j<length;j++){
    const value=(j+x[0]*4096)/(T*4096);
    samples[j]=value;samples[length+j]=-value;
   }
   return {data:samples,dims:[1,2,length],dispose(){released++}};
  });
  assert.equal(pieces,released);assert.equal(pieces,seconds===10?1:seconds===30?3:6);
  for(let i=0;i<T*4096;i+=179){
   assert(Math.abs(result.data[i]-i/(T*4096))<1e-6);
   assert.equal(result.data[i],-result.data[T*4096+i]);
  }
  const wav=Buffer.from(pcm(result,seconds).buffer);
  assert.equal(wav.byteLength,44+seconds*4*44100);
  assert.equal(wav.readUInt32LE(40)/wav.readUInt32LE(28),seconds);
 }
});
test('PD minute is synthesized in full locally and never billed as a server render',async()=>{
 const options={prompt:'тёплый дип хаус',bpm:122,seconds:60,seed:270};
 const request=new Request('https://test.invalid/api/compose',{method:'POST',
  headers:{origin:'https://serrybalka.github.io','content-type':'application/json'},body:JSON.stringify(options)});
 assert.equal((await handle(request,()=>{throw Error('budget')})).status,400);
 const v=Buffer.from(generate(options));assert.equal(v.byteLength,7680044);
 for(let i=0;i<60;i++)assert(v.subarray(44+128000*i,44+128000*(i+1)).some(n=>n>0));
 assert.notDeepEqual(v.subarray(44,1280044),v.subarray(1280044,2560044));
});
