import {generate} from './audio.mjs?v=6';
self.onmessage=({data})=>{
 try{
  const buffer=generate(data,progress=>self.postMessage({progress}));
  self.postMessage({buffer},[buffer]);
 }catch{self.postMessage({error:true})}
};
