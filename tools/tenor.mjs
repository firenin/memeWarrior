// Tenor에서 움짤 후보를 찾는다. node tools/tenor.mjs <임시폴더> "검색어" ["검색어" ...]  → <임시폴더>/found.json에 모으고 번호와 함께 출력
import {writeFileSync,readFileSync,existsSync} from 'node:fs';
const [dir,...qs]=process.argv.slice(2),file=dir+'/found.json';const all=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{};
const one=async q=>{try{const h=await(await fetch('https://tenor.com/search/'+encodeURIComponent(q.trim().replace(/ +/g,'-'))+'-gifs',{headers:{'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140 Safari/537.36','accept-language':'ko-KR,ko'},signal:AbortSignal.timeout(20000)})).text();
const s=h.match(/<script id="store-cache"[^>]*>([\s\S]*?)<\/script>/);if(!s)return console.log('##',q,'결과 없음');const m=new Map();
const walk=o=>{if(o&&typeof o=='object'){if(o.media_formats?.gif&&o.itemurl)m.set(o.id,{id:String(o.id),q,desc:o.content_description,tags:(o.tags||[]).slice(0,10).join(','),date:new Date((o.created||0)*1000).toISOString().slice(0,10),url:o.itemurl,gif:o.media_formats.gif.url,size:o.media_formats.gif.size,dims:o.media_formats.gif.dims,tiny:o.media_formats.tinygif?.url,tinySize:o.media_formats.tinygif?.size});for(const x in o)walk(o[x])}};walk(JSON.parse(s[1]));
const l=[...m.values()].filter(x=>x.size<7e6&&x.dims[0]>=300&&x.dims[1]>=200).slice(0,20);for(const x of l)all[x.id]=x;
console.log('\n##',q,l.length);for(const x of l)console.log(x.id,x.date,x.dims.join('x'),(x.size/1e6).toFixed(1)+'M','|',x.desc,'|',x.tags)}catch(e){console.log('##',q,'오류',e.message)}};
for(let i=0;i<qs.length;i+=2)await Promise.all(qs.slice(i,i+2).map(one));writeFileSync(file,JSON.stringify(all));
