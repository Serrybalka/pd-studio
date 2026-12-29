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
