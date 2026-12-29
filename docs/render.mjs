import {generate} from './audio.mjs';
self.onmessage=({data})=>{
 try{
  const buffer=generate(data,progress=>self.postMessage({progress}));
  self.postMessage({buffer},[buffer]);
 }catch{self.postMessage({error:true})}
};
