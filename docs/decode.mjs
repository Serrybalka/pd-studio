// Diffusion runs once for the full piece. Only the final conversion to audio
// uses overlapping windows to bound the decoder's temporary WASM buffers.
const stride=4096,channels=256;
export async function decodeStereo(x,frames,run,report=()=>{}){
 if(!Number.isInteger(frames)||frames<=0||x.length!==channels*frames)throw Error('Неверный размер звуковых данных');
 const width=frames<=174?frames:160,overlap=32,hop=width-overlap;
 const size=frames*stride,output=new Float32Array(2*size);
 const count=frames===width?1:1+Math.ceil((frames-width)/hop);
 for(let i=0;i<count;i++){
  const start=i*hop,n=Math.min(width,frames-start);
  report(i+1,count);
  let clip=x;
  if(count>1){
   clip=new Float32Array(channels*n);
   for(let c=0;c<channels;c++){
    const offset=c*frames+start;
    clip.set(x.subarray(offset,offset+n),c*n);
   }
  }
  const block=await run(clip,n);
  try{
   const total=n*stride,interleaved=block.dims.at(-1)===2;
   if(block.data.length!==2*total)throw Error('Неполный звук от декодера');
   // The middle half of each overlap is mixed with complementary cosine
   // weights. Both ends retain a context of at least 8 latent frames.
   const margin=i?overlap*stride/4:0;
   for(let j=margin;j<total;j++){
    const mix=j<3*margin ? .5-.5*Math.cos(Math.PI*(j-margin)/(2*margin)):1;
    const pos=start*stride+j;
    for(let k=0;k<2;k++){
     const out=k*size+pos,value=block.data[interleaved?j*2+k:k*total+j];
     output[out]=mix===1?value:output[out]*(1-mix)+value*mix;
    }
   }
  }finally{block.dispose()}
 }
 return {data:output,dims:[1,2,size]};
}
