import { generate } from '../docs/audio.mjs';
import { parse } from '../docs/model.mjs';
const origin='https://serrybalka.github.io';
const common={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
 'Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'3600','Cache-Control':'private, no-store',
 'Vary':'Origin','X-Content-Type-Options':'nosniff'};
const status=(n)=>new Response(null,{status:n,headers:common});
// A single anonymous counter for the whole test installation, not per visitor.
async function reserve(store){
 const day=new Date().toISOString().slice(0,10);
 for(let i=0;i<5;i++){
  const last=await store.getWithMetadata('renders',{type:'json'});
  const count=last?.data?.day===day?last.data.count:0;
  if(count>=20)return false;
  const result=await store.setJSON('renders',{day,count:count+1},last?{onlyIfMatch:last.etag}:{onlyIfNew:true});
  if(result.modified)return true;
 }
 return false;
}
export async function handle(request,storage){
 if(request.headers.get('origin')!==origin)return status(403);
 if(request.method==='OPTIONS')return status(204);
 if(request.method!=='POST')return status(405);
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return status(415);
 if(Number(request.headers.get('content-length'))>4096)return status(413);
 let o;
 try{
  const raw=await request.text();if(raw.length>4096)return status(413);
  o=JSON.parse(raw);parse(o);
  // Long stereo WAVs are rendered on-device, above the buffered response budget.
  if(o.seconds>30)return status(400);
  if(!Number.isInteger(o.seed)||o.seed<0||o.seed>4294967295)return status(400);
 }catch{return status(400)}
 try{
  if(!await reserve(storage()))return status(429);
  return new Response(generate(o),{status:200,headers:{...common,'Content-Type':'audio/wav','Content-Disposition':'attachment; filename="pd-studio.wav"'}});
 }catch{return status(503)}
}
