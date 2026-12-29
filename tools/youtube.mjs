// 유튜브 검색 결과(ID, 길이, 조회수, 채널, 제목). node tools/youtube.mjs "검색어" ["검색어" ...]
for(const q of process.argv.slice(2)){try{
const h=await(await fetch('https://www.youtube.com/results?hl=ko&gl=KR&search_query='+encodeURIComponent(q),{headers:{'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140 Safari/537.36','accept-language':'ko-KR,ko'},signal:AbortSignal.timeout(20000)})).text();
const m=h.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);console.log('\n##',q,m?'':'결과 없음 '+h.length);if(!m)continue;let n=0;
const walk=o=>{if(n>=8||!o||typeof o!='object')return;if(o.videoRenderer){const v=o.videoRenderer;n++;console.log(v.videoId,v.lengthText?.simpleText,v.viewCountText?.simpleText,'|',v.ownerText?.runs?.[0]?.text,'|',v.title?.runs?.map(r=>r.text).join(''));return}for(const k in o)walk(o[k])};walk(JSON.parse(m[1]));}catch(e){console.log('##',q,e.message)}await new Promise(r=>setTimeout(r,700))}
