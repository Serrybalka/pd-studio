import {randomSeed} from './model.mjs';
export const colors=[
 ['#173d48','#26c3c4','#abffe3'],
 ['#492264','#fa5387','#ffcf69'],
 ['#41306a','#8569ff','#cdadff'],
 ['#123251','#418eef','#90f6ff'],
 ['#58332d','#eb8d55','#ffdfb4'],
 ['#194040','#a0e32c','#eaff89']
];
const {sin:s,cos:c,PI,exp}=Math,turn=PI*2;
export function jacket(el,id,seed=13){
 const [shade,body,lit]=colors[id],rand=randomSeed(3234+seed);
 const w=el.width=360,h=el.height=180,ctx=el.getContext('2d');
 const grad=ctx.createLinearGradient(36,188,w,0);
 grad.addColorStop(0,'#0e111a');grad.addColorStop(.72,shade);grad.addColorStop(1,body+'b8');
 ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 ctx.strokeStyle=lit;ctx.fillStyle=body;ctx.lineWidth=1.6;
 const a=rand()*.5;
 if(id===1){
  const sun=ctx.createLinearGradient(0,20,0,133);
  sun.addColorStop(0,lit);sun.addColorStop(1,body);ctx.fillStyle=sun;
  const x=212+a*39,y=83;
  for(let i=-61;i<60;i++){let k=Math.sqrt(62*62-i*i);if(i< -10||(i+12)%9>(i+13)*.062)ctx.fillRect(x-k,y+i,k*2,1.3)}
  for(let layer=0;layer<4;layer++){
   ctx.beginPath();ctx.moveTo(-2,200);
   for(let j=0;j<=362;j+=3)ctx.lineTo(j,95+layer*16+16*s(j*.032+layer*1.6)+8*s(j*.08+layer)+rand()*5);
   ctx.lineTo(362,192);ctx.closePath();ctx.fillStyle=['#a44086','#732675','#321e5d','#181238'][layer];ctx.fill();
  }
  ctx.globalAlpha=.6;ctx.strokeStyle='#ff84dc';ctx.lineWidth=1.4;
  for(let j=0;j<12;j++){ctx.beginPath();ctx.moveTo(j*30,147);ctx.lineTo(180+3*(j*30-180),200);ctx.stroke()}
  for(let j=0;j<4;j++)ctx.fillRect(0,148+j*j*3,360,1.6);
 }else if(id===0||id===3){
  for(let j=0;j<50;j++){
   ctx.beginPath();ctx.lineWidth=id===0?1.8:3;ctx.strokeStyle=j%3?body:lit;
   ctx.globalAlpha=(id===0?.73:.45)*(.68+.28*s(j*.43));
   for(let i=0;i<362;i+=3){
    const y=id===0?61+2.35*j+32*s(i*.025+j*.062+a)+17*c(i*.044-.01*j+a)+24*s(i*.01-j*.072):
     134+j*1.5+23*c(i*.016+a)+48*s(i*.013-1.6+j*.05+a)-91*exp(-(((i-239)/79)**2));
    ctx.lineTo(i,y);
   }
   ctx.stroke();
  }
 }else{
  ctx.translate(214,80);ctx.rotate(-.25+a);
  for(let i=0;i<(id===4?44:90);i++){
   const k=i/(id===4?44:90);ctx.lineWidth=id===4?2.45:1.75;
   ctx.globalAlpha=.43+.42*c(k*5+a)**2;ctx.strokeStyle=i%3?body:lit;ctx.beginPath();
   if(id===2){ctx.rotate(.056);ctx.rect(-36-k*82,-36-k*82,72+k*164,72+k*164)}
   else if(id===4){ctx.ellipse(32*c(k*2.7),15*s(k*5),25+i*3.48,10+i*2.99,k*1.4,0,turn)}
   else{ctx.rotate(.073);ctx.ellipse(10,9,91+26*c(i*.4),22+9*s(i*.45),.12,0,turn)}
   ctx.stroke();
  }
  ctx.resetTransform();
 }
 ctx.globalAlpha=1;
 for(let j=0;j<6500;j++){ctx.fillStyle=rand()>.5?'#ffffff19':'#05040922';ctx.fillRect(rand()*w,rand()*h,1.6,1.6)}
}
export function illustration(canvas,style,seed,time,level){
 const ctx=canvas.getContext('2d'),[shade,blue,lit]=colors[style];
 const w=canvas.width,h=canvas.height,rand=randomSeed(seed),t=time*.54+rand()*5.28;
 ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w*.5,h*.555);
 const halo=ctx.createRadialGradient(0,-8,0,0,-8,w*.48);
 halo.addColorStop(0,blue+'31');halo.addColorStop(.5,shade+'29');halo.addColorStop(1,shade+'00');
 ctx.fillStyle=halo;ctx.fillRect(-w,-h,2*w,2*h);
 const col=ctx.createLinearGradient(-w*.45,0,w*.45,0);
 const edges=['#6463ff','#976cff','#ff7ad1','#8f73ff','#ff609c','#16dab3'];
 col.addColorStop(0,edges[style]+'00');col.addColorStop(.14,edges[style]);col.addColorStop(.47,blue);col.addColorStop(.7,lit);col.addColorStop(.88,blue);col.addColorStop(1,blue+'00');
 ctx.strokeStyle=col;ctx.fillStyle=col;ctx.globalCompositeOperation='lighter';
 const spin=s(t*.73),amplitude=1+level*.24;
 for(let j=0;j<85;j++){
  const v=j/84,phase=v*4.85+t*.33;
  const line=j%9===0;ctx.lineWidth=line?1.87:1.06;
  ctx.globalAlpha=(line?.64:.29)*(.8+.19*s(v*26+t));
  ctx.beginPath();
  for(let i=-250;i<=250;i+=2){
   const u=i/250,fall=1-u*u;
   const q=fall*(.7*s(u*6.8+1.6*v+spin-.23)+.4*c(u*11.3+phase)+.1*s(u*17.6-t+v*5));
   const y=(q*94*amplitude+(v-.5)*68*c(3.2*u+t*.62)+8*c(u*7-4*v+1))*fall;
   ctx.lineTo(u*w*.525,y);
   if(j%3===0&&i%8===0){
    const radius=rand()*2.2+.65;
    ctx.fillRect(u*w*.525,y+15*(rand()-.5),radius,radius);
   }
  }
  ctx.stroke();
 }
 for(let i=0;i<330;i++){
  const x=(rand()-.5)*w,y=(rand()-.5)*h*.87;
  ctx.globalAlpha=rand()*.65;const radius=.4+rand()*2.8;
  ctx.fillRect(x,y+5*s(i+t),radius,radius);
 }
 ctx.restore();
}
export function peaks(buf){
 const view=new Int16Array(buf,44);
 const am=[];let max=1;
 for(let i=0;i<160;i++){
  let a=0,b=Math.floor(i*view.length/160),end=Math.floor((i+1)*view.length/160);
  for(let j=b;j<end;j+=4)a+=view[j]*view[j];
  a=Math.sqrt(a/Math.max(1,end-b));max=Math.max(a,max);am.push(a);
 }
 return am.map(v=>Math.round(100*v/max));
}
export function timeline(canvas,points,pos){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);
 const N=Math.max(50,Math.round(canvas.clientWidth/4.15)),dx=w/N;
 for(let i=0;i<N;i++){
  const p=points?.[Math.floor(i*160/N)]??0;
  const height=Math.max(6,Math.pow(p*.01,.78)*(h-6));
  ctx.fillStyle=i/N<pos?'#e1fa0a':'#777981';
  ctx.beginPath();ctx.roundRect(i*dx+dx*.17,(h-height)/2,dx*.62,height,dx/3);ctx.fill();
 }
}
