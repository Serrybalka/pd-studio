import {generate} from '../docs/audio.mjs';
import {peaks} from '../docs/art.mjs';
import {writeFileSync} from 'node:fs';
const demos=[
 ['Ночной импульс','Ночной синтвейв, глубокий бас, мягкие клавиши и переливающееся арпеджио, 106 BPM',15,1200571],
 ['Тёплый воздух','Атмосферный дип-хаус, упругий грув, стеклянные колокола и тёплый бас, 122 BPM',20,592341],
 ['За пределами','Воздушный эмбиент без ударных, космическое эхо и мягкий хор без слов, 78 BPM',30,6722094]
];
const data=demos.map(([name,prompt,seconds,seed],i)=>{
 const opts={prompt,seconds,seed};
 return {id:'demo-'+i,demo:true,name,opts,peaks:peaks(generate(opts))};
});
writeFileSync('docs/demos.mjs','export default '+JSON.stringify(data)+';\n');
