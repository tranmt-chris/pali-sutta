const CACHE='pali-sutta-v16',AUDIO_CACHE='pali-sutta-offline-audio-v1';
const CORE=['./','./index.html','./styles.css?v=12','./app.js?v=14','./sync.mjs?v=14','./manifest.webmanifest','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png','./content/index.json','./content/word-guide/words.json','./content/word-guide/dpd-index.json'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(CORE.map(path=>new Request(path,{cache:'reload'})));const r=await c.match('./content/index.json');const index=await r.json();const texts=Object.values(index.collections).flat().map(t=>t.path);const dpd=await (await c.match('./content/word-guide/dpd-index.json')).json();await c.addAll([...texts,...dpd.shards.map(s=>'./content/word-guide/'+s)].map(path=>new Request(path,{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('pali-sutta-')&&k!==CACHE&&k!==AUDIO_CACHE)await caches.delete(k);await self.clients.claim()})()));
// Media elements commonly request byte ranges, even when reading a completely saved file.
async function storedAudioResponse(response,range){
 if(!range)return response;
 const body=await response.blob(),size=body.size,m=/^bytes=(\d*)-(\d*)$/i.exec(range.trim());
 let start=0,end=size-1;
 if(m&&m[1]){start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]))}
 else if(m&&m[2])start=Math.max(0,size-Number(m[2]));
 if(!m||(!m[1]&&!m[2])||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size,'Accept-Ranges':'bytes'}});
 const headers=new Headers({'Content-Type':response.headers.get('Content-Type')||'application/octet-stream','Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':String(end-start+1)});
 return new Response(body.slice(start,end+1),{status:206,headers});
}
async function mediaResponse(req){
 // Explicit refreshes fetch the complete current file instead of a saved version.
 if(req.cache!=='reload'&&await caches.has(AUDIO_CACHE)){
  const saved=await (await caches.open(AUDIO_CACHE)).match(req.url,{ignoreVary:true});
  if(saved?.status===200)return storedAudioResponse(saved,req.headers.get('range'));
 }
 return fetch(req);
}
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 if(req.destination==='audio'||/\.(mp3|m4a|wav|ogg|opus|webm|aac|flac)$/i.test(url.pathname)){event.respondWith(mediaResponse(req));return}
 if(req.headers.has('range'))return;
 event.respondWith((async()=>{const c=await caches.open(CACHE);try{const response=await fetch(req,{cache:'no-cache'});if(response.ok)await c.put(req,response.clone());return response}catch{const cached=await c.match(req,{ignoreVary:true});if(cached)return cached;if(req.mode==='navigate')return c.match('./index.html',{ignoreVary:true});return new Response('Offline and not cached',{status:503})}})());
});
