import {markerFor,sectionAtTime,markerEnd,collectionNeighbor,initialReaderPage,recordingParts,partForSection,normalizeRepeatMode,nextRepeatMode,playbackCompletion,offlineAudioPlan} from './sync.mjs?v=14';
const $=id=>document.getElementById(id), main=$('main'), audio=$('reader-audio'), app=$('app');
const esc=(v='')=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=v=>encodeURIComponent(v), normalize=v=>String(v??'').toLowerCase().normalize('NFC').replace(/ṁ/g,'ṃ');
const fmt=s=>Number.isFinite(s)?`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`:'0:00';
const nikayas=[['dn','Dīgha Nikāya'],['mn','Majjhima Nikāya'],['sn','Saṃyutta Nikāya'],['an','Aṅguttara Nikāya'],['kn','Khuddaka Nikāya']];
const db={index:null,meta:new Map(),texts:new Map(),words:new Map(),dpd:new Map(),headwords:new Map(),compilations:new Map()};
function load(k,fallback){try{return JSON.parse(localStorage.getItem('ps-'+k))??fallback}catch{return fallback}}
function save(k,v){try{localStorage.setItem('ps-'+k,JSON.stringify(v))}catch{}}
const favs=new Set(load('favourites',[])), favCollections=new Set(load('favourite-collections',[])), positions=load('positions',{});
const oldTranslation=load('translation-by-text',{}),lastId=load('last',{})?.id;
const savedPrefs=load('preferences',{});
const prefs=Object.assign({theme:'system',size:25,follow:true,speed:1,repeatMode:'off',english:Boolean(oldTranslation[lastId])},savedPrefs);
prefs.repeatMode=normalizeRepeatMode(savedPrefs.repeatMode??savedPrefs.repeat);delete prefs.repeat;
let route='',lastBrowse='collections',reader=null,navToken=0,sheetType='',selectedWord='',toastTimer,pendingPage=null;
function isDark(){return prefs.theme==='dark'||(prefs.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches)}
function theme(){document.documentElement.dataset.theme=isDark()?'dark':'light';document.documentElement.style.setProperty('--pali-size',`${Math.max(18,Math.min(34,Number(prefs.size)||25))}px`)}theme();matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{theme();const toggle=document.querySelector('#sheet [data-action=theme]');if(toggle)toggle.setAttribute('aria-checked',String(isDark()))});
function message(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2200)}
function prefSave(){save('preferences',prefs)}
prefSave();
function icon(label,action,glyph,opts=''){return `<button type="button" class="icon ${action==='back'?'back':''}" data-action="${action}" aria-label="${esc(label)}" ${opts}>${glyph}</button>`}
function row(title,href,sub=''){return `<a class="list-row" href="${esc(href)}"><span class="list-main"><span class="list-title">${esc(title)}</span>${sub?`<span class="list-sub">${esc(sub)}</span>`:''}</span><span aria-hidden="true" class="chevron">›</span></a>`}
function readLink(id,from=route){return `#read/${key(id)}?from=${key(from)}`}
function textRow(t,subtitle=t.title){return row(t.paliTitle||t.title,readLink(t.id),subtitle===t.paliTitle?'':subtitle)}
function browseHead(title,back,extra=''){return `<header class="browse-header"><a class="icon back" aria-label="Back" href="#${esc(back)}">‹</a><h1>${esc(title)}</h1>${extra}</header>`}
function titleFor(n){return nikayas.find(x=>x[0]===n)?.[1]||n}
function listHtml(rows){return `<div class="library-list">${rows.join('')}</div>`}
function noTexts(){return '<p class="empty">No texts have been added yet.</p>'}
function showSutta(parts){const [_,area,bookKey]=parts;if(!area){main.innerHTML=listHtml([row('Chants','#sutta/chants'),...nikayas.map(([id,label])=>row(label,`#sutta/${id}`))]);return}
 if(area==='chants'){const items=db.index.collections.chanting??[];if(!bookKey){const groups=[...new Set(items.map(t=>t.group))];main.innerHTML=browseHead('Chants','sutta')+listHtml(groups.map(g=>row(g,`#sutta/chants/${key(g)}`)));return}main.innerHTML=browseHead(bookKey,'sutta/chants')+listHtml(items.filter(t=>t.group===bookKey).map(t=>textRow(t)));return}
 if(!nikayas.some(([id])=>id===area)){location.hash='#collections';return}
 const available=[...db.meta.values()].filter(t=>t.canonical?.some(c=>c.nikaya===area));if(!bookKey){const books=[...new Set(available.flatMap(t=>t.canonical.filter(c=>c.nikaya===area).map(c=>c.book)))].sort((a,b)=>a==='Dhammapada'?-1:b==='Dhammapada'?1:a.localeCompare(b));main.innerHTML=browseHead(titleFor(area),'sutta')+(books.length?listHtml(books.map(b=>row(b,`#sutta/${area}/${key(b)}`))):noTexts());return}
 const matching=available.filter(t=>t.canonical.some(c=>c.nikaya===area&&c.book===bookKey));main.innerHTML=browseHead(bookKey,`sutta/${area}`)+(matching.length?listHtml(matching.map(t=>{const r=t.canonical.find(c=>c.nikaya===area&&c.book===bookKey)?.reference;return textRow(t,r?`${r} · ${t.title}`:t.title)})):noTexts())}
function collectionRow(c){return row(c.title,`#collections/${key(c.id)}`,`${c.textIds.length} ${c.textIds.length===1?'text':'texts'}`)}
function showCollections(parts){const id=parts[1];if(!id){main.innerHTML=db.compilations.size?listHtml([...db.compilations.values()].map(collectionRow)):noTexts();return}const c=db.compilations.get(id);if(!c){main.innerHTML=browseHead('Collections','collections')+noTexts();return}const saved=favCollections.has(id);main.innerHTML=browseHead(c.title,'collections',`<button type="button" class="icon ${saved?'faved':''}" data-collection-fav="${esc(id)}" aria-label="${saved?'Remove collection from favourite':'Favourite collection'}" aria-pressed="${saved}">${saved?'★':'☆'}</button>`)+(c.description?`<p class="browse-caption">${esc(c.description)}</p>`:'')+listHtml(c.textIds.map(id=>db.meta.get(id)).filter(Boolean).map(t=>textRow(t)))}
function showFavourite(){const t=[...favs].map(id=>db.meta.get(id)).filter(Boolean),c=[...favCollections].map(id=>db.compilations.get(id)).filter(Boolean);main.innerHTML=!t.length&&!c.length?'<p class="empty">No favourites yet.</p>':`${t.length?'<h2 class="group-title">Suttas and chants</h2>'+listHtml(t.map(x=>textRow(x))):''}${c.length?'<h2 class="group-title">Collections</h2>'+listHtml(c.map(collectionRow)):''}`}
function browseToggle(isReader,active='collections'){app.classList.toggle('reader',isReader);$('library-header').hidden=isReader;$('library-nav').hidden=isReader;document.querySelectorAll('[data-tab]').forEach(a=>{const on=a.dataset.tab===active;a.classList.toggle('active',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})}
async function getText(id){if(db.texts.has(id))return db.texts.get(id);const t=db.meta.get(id);if(!t)throw Error('This text is not available.');const response=await fetch(t.path);if(!response.ok)throw Error('Unable to read this text.');const data=await response.json();db.texts.set(id,data);return data}
function safeBrowse(v){return /^(sutta|collections|favourite)(\/[^?]*)?$/.test(v||'')?v:'collections'}
function partsOf(v){try{return v.split('/').map(decodeURIComponent)}catch{return ['sutta']}}
function canonicalRoute(hash){const [path,query='']=hash.split('?'),parts=partsOf(path);let p=parts[0]||'collections';if(p==='home'||!path)return 'collections';if(p==='chanting')return 'sutta/chants';if(p==='dhammapada')return 'sutta/kn/Dhammapada';if(p==='saved')return 'favourite';if(p==='studio')return 'sutta';return path+(query?`?${query}`:'')}
function sct(){return reader?.text.sections[reader.pos]}
function showEnglish(){return Boolean(prefs.english)}
function neighborText(direction){if(!reader)return null;const [type,id]=partsOf(reader.back);if(type!=='collections'||!id)return null;return collectionNeighbor(db.compilations.get(id)?.textIds,reader.text.id,direction)}
function crossCollection(direction,autoplay=false){const id=neighborText(direction);if(!id)return false;const href=readLink(id,reader.back);pendingPage={route:href.slice(1),edge:direction>0?'first':'last',autoplay};location.hash=href;return true}
function allRecordings(){return reader?(db.index.recordings??[]).filter(r=>r.textId===reader.text.id):[]}
function parts(){return reader?.record?recordingParts(reader.record,reader.text.sections):[]}
function activePart(){return parts()[reader?.partIndex??0]}
function playableDuration(){const part=activePart();return reader?.pendingSeek==null&&Number.isFinite(audio.duration)?audio.duration:part?.duration??0}
function audioUrl(v){if(/^https:\/\//i.test(v))return v;return new URL(String(v).replace(/^\/+/,''),document.baseURI).href}
function savePosition(){if(reader){positions[reader.text.id]=reader.pos;save('positions',positions);save('last',{id:reader.text.id})}}
function wordMarkup(content){let i=0;return String(content).split('\n').map(line=>/^\s*(?:\(repeat three times\)|Meditation of Loving Kindness|May all beings be well and happy\.)\s*$/i.test(line)?esc(line):line.split(/([\p{L}\p{M}’'-]+)/u).map(w=>{if(!/\p{L}/u.test(w))return esc(w);i++;return `<button type="button" class="word ${selectedWord===`${i}:${w}`?'selected':''}" data-word="${esc(w)}" data-occurrence="${i}" aria-label="Meaning of ${esc(w)}">${esc(w)}</button>`}).join('')).join('\n')}
function updateReadingText(){const s=sct();if(!s||!$('pali-text'))return;$('pali-text').innerHTML=wordMarkup(s.pali);$('translation').hidden=!showEnglish();$('translation').innerHTML=(s.englishHeading?.trim()?`<h2 class="english-heading">${esc(s.englishHeading)}</h2>`:'')+`<div class="translation-text">${esc(s.english??'')}</div>`}
const repeatLabels={off:'Off',page:'Repeat current page',sutta:'Repeat current Sutta'};
function repeatIcon(mode){return `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>${mode==='page'?'<path d="m11 10 1.5-1v6"/>':''}</svg>`}
function repeatButton(){const mode=prefs.repeatMode,label=repeatLabels[mode];return `<button type="button" id="repeat-btn" class="icon repeat-control" data-action="repeat-cycle" data-mode="${mode}" aria-label="Repeat: ${esc(label)}" title="Repeat: ${esc(label)}">${repeatIcon(mode)}</button>`}
function buildDock(){const r=reader.record;if(!r)return '';
 const duration=playableDuration(),now=reader.pendingSeek===Infinity?duration:reader.pendingSeek??audio.currentTime??0;
 const recordings=allRecordings();
 const choices=recordings.length>1?`<div class="listen-choices"><button type="button" class="recording-picker" data-action="choose-recording" aria-label="Choose chanting recording">${esc(r.title)} ▾</button></div>`:'';
 return `<section class="listen-dock" aria-label="Chanting player">${choices}<div class="listen-progress"><span id="audio-now">${fmt(now)}</span><input id="seek" type="range" min="0" max="${duration}" step="0.05" value="${now}" aria-label="Recording position" ${duration?'':'disabled'}><span id="audio-total">${fmt(duration)}</span></div><div class="listen-row">${repeatButton()}<span class="player-divider" aria-hidden="true"></span><button type="button" class="icon restart" data-action="restart" aria-label="Go to start of chanting" title="Go to start of chanting">⏮︎</button><button type="button" id="play-btn" class="icon play" data-action="toggle-play" aria-label="${audio.paused?'Play chanting':'Pause chanting'}">${audio.paused?'▶':'Ⅱ'}</button><button type="button" class="icon end" data-action="end" aria-label="Go to end of chanting" title="Go to end of chanting">⏭︎</button><button type="button" class="player-control speed" data-action="speed" aria-label="Playback speed ${prefs.speed} times">${prefs.speed}×</button></div></section>`
}
function formatPaliHeading(value){const m=/^Dhammapada (\d+)$/.exec(value??'');return m?`<strong>Dhammapada</strong> ${esc(m[1])}`:esc(value)}
function jumpLabel(s){const name=s.passageName?.trim()||s.pali.split(/\r?\n/).map(line=>line.trim()).find(Boolean)||'';return name===`Dhammapada ${s.number}`?name:`${s.number} · ${name}`}
function renderReader(){if(!reader)return;const t=reader.text,s=sct(),fav=favs.has(t.id),listening=Boolean(reader.record);main.innerHTML=`<header class="reader-head"><a class="icon back" href="#${esc(reader.back)}" aria-label="Back to library">‹</a><div class="reader-titles"><h1 lang="pi">${esc(t.paliTitle||t.title)}</h1>${t.title&&t.title!==t.paliTitle?`<p class="english-title" lang="en">${esc(t.title)}</p>`:''}</div><button type="button" class="icon ${fav?'faved':''}" data-action="favourite" aria-label="${fav?'Remove text from favourite':'Favourite text'}" aria-pressed="${fav}">${fav?'★':'☆'}</button>${icon('Reading options','options','⋮')}</header><section class="reading-space" id="reading-space">${s.paliHeading?`<p class="pali-heading">${formatPaliHeading(s.paliHeading)}</p>`:''}<div id="pali-text" class="pali-text" lang="pi"></div><div id="translation" class="translation" lang="en" ${showEnglish()?'':'hidden'}></div></section><div class="reader-bottom ${listening?'with-audio':''}"><footer class="reader-pager">${icon('Previous page','prev','‹',reader.pos===0&&!neighborText(-1)?'disabled':'')}<button type="button" class="page-count" data-action="jump" aria-label="Jump to section">${reader.pos+1} / ${t.sections.length}</button>${icon('Next page','next','›',reader.pos===t.sections.length-1&&!neighborText(1)?'disabled':'')}</footer>${buildDock()}</div><div id="sheet-backdrop" class="sheet-backdrop" hidden></div><section id="sheet" class="sheet" aria-live="polite" hidden></section>`;sheetType='';selectedWord='';updateReadingText();savePosition();}
function setPage(pos,seek=true){if(!reader)return;if(seek&&(pos<0||pos>=reader.text.sections.length)){crossCollection(pos<0?-1:1);return}const target=Math.max(0,Math.min(reader.text.sections.length-1,pos));if(reader.pos===target)return;reader.pos=target;reader.scrubbing=false;if(seek)reader.jumpedToEnd=false;
 if(reader.record&&seek){const list=parts(),idx=partForSection(list,reader.text.sections,sct().id),part=list[idx],marker=markerFor(part,sct().id);
  if(idx>=0&&idx!==reader.partIndex){loadPart(idx,marker?.start??0,!audio.paused);window.scrollTo({top:0,behavior:'instant'});return}
  if(marker&&reader.pendingSeek!=null)reader.pendingSeek=marker.start;
  else if(marker&&Number.isFinite(audio.duration))audio.currentTime=Math.min(marker.start,audio.duration);
  else if((!part||part.markers?.length)&&prefs.follow&&!audio.paused)audio.pause();
 }
 const keepOptions=!seek&&sheetType==='options';renderReader();if(keepOptions)showOptions();window.scrollTo({top:0,behavior:'instant'})
}
function releaseReader(){const old=reader;reader=null;if(old){audio.pause();audio.removeAttribute('src');audio.load()}}
function closeSheet(){const sheet=$('sheet');if(!sheet)return;sheet.hidden=true;sheet.classList.remove('word-sheet');$('sheet-backdrop').hidden=true;sheetType='';selectedWord='';updateReadingText();}
function sheetContent(title,html,word=false){const sheet=$('sheet');if(!sheet)return;sheet.classList.toggle('word-sheet',word);sheet.innerHTML=`<header class="sheet-head"><h2>${esc(title)}</h2>${icon('Close','close-sheet','×')}</header>${html}`;sheet.hidden=false;$('sheet-backdrop').hidden=word;}
const dpdAttribution='<p class="dictionary-credit"><a href="https://www.dpdict.net/" target="_blank" rel="noopener noreferrer">Digital Pāḷi Dictionary</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-NC-SA 4.0</a></p>';
function senseHtml(d,first=false){return `<div class="dictionary-sense">${first?'':`<p class="dictionary-lemma">${esc(d.lemma)} · ${esc(d.pos)}</p>`}<p class="definition">${esc(d.meaning)}</p><p class="grammar">${first?`${esc(d.lemma)} · ` : ''}${esc(d.grammar||d.pos)}</p>${d.construction?`<p class="grammar">Breakdown: ${esc(d.construction.replace(/\n/g,'; '))}</p>`:''}</div>`}
function definitionHtml(word){const normalized=normalize(word),manual=db.words.get(normalized),d=db.dpd.get(normalized),senses=(d?.ids??[]).map(id=>db.headwords.get(id)).filter(Boolean),preferred=manual||d?.contextual&&d;let html='';
 if(preferred){html+=`<p class="definition">${esc(preferred.meaning)}</p>${preferred.grammar?`<p class="grammar">${esc(preferred.grammar)}</p>`:''}${d?.contextual&&!manual?'<p class="grammar contextual-label">Contextual gloss · reviewable</p>':''}`}
 else if(senses.length)html+=senseHtml(senses[0],true);
 if(d?.matched)html+=`<p class="grammar">Lookup form: ${esc(d.matched)}</p>`;
 if(d?.forms?.length)html+=`<details class="dictionary-details"><summary>Grammatical forms</summary><p class="grammar">${esc(d.forms.join(' · '))}</p></details>`;
 const other=senses.slice(preferred?0:1);
 if(other.length)html+=`<details class="dictionary-details"><summary>${preferred?'Dictionary entries':'Other dictionary meanings'} (${other.length})</summary>${other.map(x=>senseHtml(x)).join('')}</details>`;
 if(senses.length)html+=dpdAttribution;
 return html||'<p class="grammar">No word meaning added yet.</p>';
}
function showWord(word,occurrence){const id=`${occurrence}:${word}`;if(sheetType==='word'&&selectedWord===id){closeSheet();return}selectedWord=id;sheetType='word';sheetContent(word,definitionHtml(word),true);updateReadingText()}

function toggleOption(label,action,on){return `<button type="button" role="switch" aria-checked="${Boolean(on)}" class="option toggle-option" data-action="${action}"><span>${esc(label)}</span><span class="toggle-switch" aria-hidden="true"></span></button>`}
function showOptions(){ensureBrowseSheet();sheetType='options';selectedWord='';updateReadingText();sheetContent(reader?'Reading options':'Options',toggleOption('English translation','translate',showEnglish())+`<div class="option"><span>Text size</span><div class="settings-buttons"><button type="button" data-action="smaller" aria-label="Smaller text">A−</button><button type="button" data-action="larger" aria-label="Larger text">A+</button></div></div>`+toggleOption('Dark appearance','theme',isDark())+toggleOption('Follow along with audio (auto-turn page)','follow',prefs.follow)+`<div id="offline-option"></div><button type="button" class="option" data-action="reload-app"><span>Reload app</span><span aria-hidden="true">↻</span></button>`);renderOfflineOption();refreshOfflineStatus()}

const APP_CACHE='pali-sutta-v18', AUDIO_CACHE='pali-sutta-offline-audio-v1';
const offlineState={ready:false,checking:true,cached:new Set(),job:null,error:''};
let offlineCheck=0;
function offlineSupported(){return 'serviceWorker' in navigator&&'caches' in window}
function offlineScope(){const [type,id]=partsOf(reader?.back||route);return type==='collections'&&db.compilations.has(id)?id:null}
function offlinePlan(){return offlineAudioPlan(db.index,offlineScope(),document.baseURI)}
function ensureBrowseSheet(){if(!$('sheet'))main.insertAdjacentHTML('beforeend','<div id="sheet-backdrop" class="sheet-backdrop" hidden></div><section id="sheet" class="sheet" aria-live="polite" hidden></section>')}
const absolute=v=>new URL(v,document.baseURI).href;
const offlineCorePaths=['./','index.html','app.js?v=16','styles.css?v=12','sync.mjs?v=14','manifest.webmanifest','assets/icon.svg','assets/icon-192.png','assets/icon-512.png','content/index.json','content/word-guide/words.json','content/word-guide/dpd-index.json'];
function cachedFile(cache,path){return cache.match(absolute(path),{ignoreVary:true})}
async function neededOfflinePaths(cache){
 const dpd=await cachedFile(cache,'content/word-guide/dpd-index.json');if(!dpd)return null;
 const shards=(await dpd.json()).shards??[];
 return [...offlineCorePaths,...Object.values(db.index.collections).flat().map(t=>t.path),...shards.map(s=>'content/word-guide/'+s)];
}
async function coreIsReady(){
 if(!db.index||!await caches.has(APP_CACHE))return false;
 const reg=await navigator.serviceWorker.getRegistration();
 if(!navigator.serviceWorker.controller&&!reg?.active)return false;
 const cache=await caches.open(APP_CACHE),needed=await neededOfflinePaths(cache);
 if(!needed)return false;
 const results=await Promise.all(needed.map(path=>cachedFile(cache,path)));
 return results.every(Boolean);
}
async function refreshOfflineStatus(){
 const seq=++offlineCheck;
 if(!offlineSupported()){offlineState.checking=false;renderOfflineOption();return}
 try{const ready=await coreIsReady();const cached=await caches.has(AUDIO_CACHE)?new Set((await (await caches.open(AUDIO_CACHE)).keys()).map(r=>r.url)):new Set();
 if(seq!==offlineCheck)return;offlineState.ready=ready;offlineState.cached=cached;offlineState.checking=false;
 }catch{if(seq!==offlineCheck)return;offlineState.checking=false;offlineState.ready=false}
 renderOfflineOption();
}
function renderOfflineOption(){
 const host=$('offline-option');if(!host||sheetType!=='options')return;
 const reload=document.querySelector('#sheet [data-action=reload-app]');if(reload)reload.disabled=Boolean(offlineState.job);
 if(!offlineSupported()){host.innerHTML='<p class="offline-note">Offline downloads are not supported in this browser.</p>';return}
 const scope=offlineScope(),{urls,external}=offlinePlan(),saved=urls.filter(url=>offlineState.cached.has(url)).length,complete=offlineState.ready&&saved===urls.length;
 const job=offlineState.job, label=scope?'Download collection for offline use':'Download library for offline use';
 let note=offlineState.checking?'Checking offline availability…':complete?(external.length?'Text and hosted audio available offline.':'Available offline on this device.'):(offlineState.ready?'Text and dictionary already available offline.':'Text and dictionary will be saved for offline reading.');
 if(!complete&&urls.length)note+=' '+saved+' of '+urls.length+' audio files saved.';
 if(complete&&urls.length)note+=' '+urls.length+' audio '+(urls.length===1?'file':'files')+' saved.';
 if(external.length)note+=' '+external.length+' externally hosted '+(external.length===1?'recording requires':'recordings require')+' internet.';
 if(job)note=job.phase==='prepare'?'Preparing the offline library…':job.done+' of '+job.total+' audio files saved…';
 if(offlineState.error&&!job)note=offlineState.error;
 const buttonLabel=job?'Downloading…':complete&&urls.length?'Refresh offline download':complete?'Available offline':label;
 host.innerHTML=`<button type="button" class="option offline-action" data-action="offline-download" ${job||offlineState.checking||complete&&!urls.length?'disabled':''}><span>${esc(buttonLabel)}</span><span aria-hidden="true">${complete&&!job?'✓':'↓'}</span></button><p class="offline-note" role="status">${esc(note)}</p>${!scope&&offlineState.cached.size&&!job?'<button type="button" class="option" data-action="offline-clear"><span>Remove downloaded audio</span><span aria-hidden="true">×</span></button>':''}`;
}
async function waitForOfflineCore(){
 try{await navigator.serviceWorker.register('sw.js')}catch{}
 for(let attempt=0;attempt<60;attempt++){
  if(await coreIsReady())return;
  const reg=await navigator.serviceWorker.getRegistration();
  if(reg?.active&&!reg.installing&&await caches.has(APP_CACHE)){
   // Repair any uncached pages introduced by a CMS content update or lost from cache.
   if(!navigator.onLine)break;
   const cache=await caches.open(APP_CACHE);
   async function ensure(path){
    if(await cachedFile(cache,path))return;
    const url=absolute(path),response=await fetch(url,{cache:'reload'});
    if(!response.ok)throw Error('Unable to save the offline library. Please try again.');
    await cache.put(url,response);
   }
   await ensure('content/word-guide/dpd-index.json');
   const needed=await neededOfflinePaths(cache);
   for(let i=0;i<needed.length;i+=8)await Promise.all(needed.slice(i,i+8).map(ensure));
   if(await coreIsReady())return;
  }
  await new Promise(resolve=>setTimeout(resolve,500));
 }
 throw Error('Offline library is not ready. Connect to the internet and reload the app, then try again.');
}
async function downloadOffline(){
 if(!offlineSupported()||offlineState.job||offlineState.checking)return;
 const {urls,external}=offlinePlan(),refresh=offlineState.ready&&urls.every(url=>offlineState.cached.has(url));
 if(!navigator.onLine&&!offlineState.ready){offlineState.error='Connect to the internet to download the library.';renderOfflineOption();return}
 offlineState.job={phase:'prepare',done:0,total:urls.length};offlineState.error='';renderOfflineOption();
 try{
  await waitForOfflineCore();offlineState.ready=true;
  const cache=await caches.open(AUDIO_CACHE);offlineState.job.phase='audio';renderOfflineOption();
  for(const url of urls){
   if(refresh||!await cache.match(url,{ignoreVary:true})){
    const response=await fetch(url,{cache:'reload'});
    if(response.status!==200||response.headers.get('Content-Type')?.includes('text/html'))throw Error('One of the audio files could not be downloaded. Please retry.');
    await cache.put(url,response);
   }
   offlineState.cached.add(url);offlineState.job.done++;renderOfflineOption();
  }
  message(external.length?'Offline text and hosted audio saved.':'Available offline.');
 }catch(e){offlineState.error=e?.name==='QuotaExceededError'?'Not enough device storage. Remove some downloads and try again.':e?.message||'Download failed. Please check your connection and try again.'}
 finally{offlineState.job=null;await refreshOfflineStatus()}
}
async function clearOfflineAudio(){
 if(offlineState.job||!offlineSupported())return;
 try{await caches.delete(AUDIO_CACHE);offlineState.error='';await refreshOfflineStatus();message('Downloaded audio removed. Text remains available offline.')}catch{message('Unable to remove downloaded audio.')}
}
async function reloadApp(){
 if(offlineState.job)return;
 const control=document.querySelector('#sheet [data-action=reload-app]');if(control){control.disabled=true;control.firstElementChild.textContent='Reloading…'}
 if(navigator.onLine&&'serviceWorker' in navigator){
  try{await Promise.race([navigator.serviceWorker.getRegistration().then(reg=>reg?.update()),new Promise(resolve=>setTimeout(resolve,4000))])}catch{}
 }
 location.reload();
}
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('controllerchange',()=>refreshOfflineStatus());

function pageRecording(){const list=parts(),index=partForSection(list,reader.text.sections,sct().id),part=list[index];return {index,part,marker:markerFor(part,sct().id)}}
async function cycleRepeat(){const {index,part,marker}=pageRecording(),mode=nextRepeatMode(prefs.repeatMode,Boolean(marker));prefs.repeatMode=mode;prefSave();
 if(mode==='page'&&marker){if(index!==reader.partIndex){await loadPart(index,marker.start,!audio.paused);return}const end=markerEnd(part,sct().id,audio.duration);if(reader.pendingSeek!=null){reader.pendingSeek=marker.start;reader.jumpedToEnd=false}else if(audio.currentTime<marker.start||audio.currentTime>=end){reader.jumpedToEnd=false;audio.currentTime=marker.start}}
 const button=$('repeat-btn');if(button){const label='Repeat: '+repeatLabels[mode];button.dataset.mode=mode;button.setAttribute('aria-label',label);button.title=label;button.innerHTML=repeatIcon(mode)}syncAudio();
}
function showJump(){sheetType='jump';selectedWord='';updateReadingText();sheetContent('Jump to section',`<select id="jump-select" aria-label="Choose section">${reader.text.sections.map((s,i)=>`<option value="${i}" ${i===reader.pos?'selected':''}>${esc(jumpLabel(s))}</option>`).join('')}</select>`);}
function recordingsMenu(){const recs=allRecordings();if(recs.length<2)return;sheetType='recordings';sheetContent('Chanting recordings',recs.map(r=>`<button type="button" class="option recording-option" data-record="${esc(r.id)}"><span>${esc(r.title)}${r.speaker?`<small> · ${esc(r.speaker)}</small>`:''}</span><span>▶</span></button>`).join(''))}
async function loadPart(index,seek=0,play=true){
 const part=parts()[index];if(!reader?.record||!part)return;
 const state=reader;audio.pause();reader.partIndex=index;reader.pendingSeek=seek;reader.scrubbing=false;reader.jumpedToEnd=seek===Infinity;
 audio.src=audioUrl(part.audio);audio.defaultPlaybackRate=prefs.speed;audio.load();audio.playbackRate=prefs.speed;renderReader();
 if(play)try{await audio.play()}catch{if(reader===state&&reader.partIndex===index)message('Press play to listen.')}
}
async function startListening(id,play=false,fromBeginning=false){const r=allRecordings().find(x=>x.id===id);if(!r||!reader)return;reader.record=r;
 const list=parts();let index=fromBeginning?0:partForSection(list,reader.text.sections,sct().id);
 if(fromBeginning&&prefs.follow){const first=reader.text.sections.findIndex(s=>s.id===list[0]?.firstSectionId);if(first>=0)reader.pos=first}
 if(index<0){index=0;if(play&&prefs.follow){const first=reader.text.sections.findIndex(s=>s.id===list[0]?.firstSectionId);if(first>=0)reader.pos=first}}
 await loadPart(index,fromBeginning?0:markerFor(list[index],sct().id)?.start??0,play);
}
async function restartRecording(play=!audio.paused){
 const first=parts()[0];if(!reader?.record||!first)return;
 if(prefs.follow){const index=reader.text.sections.findIndex(s=>s.id===first.firstSectionId);if(index>=0)reader.pos=index;}
 await loadPart(0,0,play);
 if(prefs.follow)window.scrollTo({top:0,behavior:'instant'});
}
async function endRecording(){
 const list=parts(),last=list.at(-1);if(!reader?.record||!last)return;
 if(prefs.follow){const index=reader.text.sections.findIndex(s=>s.id===last.lastSectionId);if(index>=0)reader.pos=index;}
 await loadPart(list.length-1,Infinity,false);
 if(prefs.follow)window.scrollTo({top:0,behavior:'instant'});
}
function syncAudio(){const part=activePart();if(!reader?.record||!part)return;
 if(prefs.repeatMode==='page'&&!audio.paused&&reader.pendingSeek==null&&!reader.scrubbing){const m=markerFor(part,sct().id),end=markerEnd(part,sct().id,audio.duration);if(m&&Number.isFinite(end)&&audio.currentTime>=end-.045){audio.currentTime=m.start;return}}
 if(prefs.follow&&!audio.paused&&reader.pendingSeek==null&&!reader.scrubbing){const id=sectionAtTime(part,audio.currentTime),index=reader.text.sections.findIndex(s=>s.id===id);if(index!==-1&&index!==reader.pos){setPage(index,false);return}}
 const seek=$('seek');if(seek){const duration=playableDuration(),now=reader.pendingSeek===Infinity?duration:reader.pendingSeek??audio.currentTime;seek.max=duration;seek.disabled=!duration;if(!reader.scrubbing)seek.value=now;$('audio-now').textContent=fmt(now);$('audio-total').textContent=fmt(duration)}
 const b=$('play-btn');if(b){b.textContent=audio.paused?'▶':'Ⅱ';b.setAttribute('aria-label',audio.paused?'Play chanting':'Pause chanting')}
}
audio.addEventListener('loadedmetadata',()=>{if(reader?.record&&reader.pendingSeek!=null){const end=reader.pendingSeek===Infinity;const target=end?audio.duration:Math.min(reader.pendingSeek,audio.duration);reader.pendingSeek=null;if(Number.isFinite(target))audio.currentTime=target;else if(end)message('Recording end is not available.');syncAudio()}});
for(const event of ['timeupdate','seeking','durationchange','play','pause'])audio.addEventListener(event,syncAudio);
audio.addEventListener('ended',()=>{
 const part=activePart();if(!part||!reader?.record)return;
 const marker=markerFor(part,sct().id),next=reader.partIndex+1,clip=parts()[next];
 const action=playbackCompletion({repeatMode:prefs.repeatMode,hasPageMarker:Boolean(marker),hasNextPart:Boolean(clip),hasNextText:Boolean(neighborText(1)),jumpedToEnd:reader.jumpedToEnd});
 if(action==='repeat-page'){audio.currentTime=marker.start;audio.play().catch(()=>message('Press play to listen.'));return}
 if(action==='repeat-sutta'){restartRecording(true);return}
 if(action==='next-text'){crossCollection(1,true);return}
 if(action==='next-part'){if(prefs.follow){const i=reader.text.sections.findIndex(s=>s.id===clip.firstSectionId);if(i>=0)reader.pos=i}loadPart(next,0,true);return}
 syncAudio();
});
audio.addEventListener('error',()=>{if(reader?.record)message(navigator.onLine?'Unable to load this recording.':'Recording not available offline. Download it in Options when connected.')});
async function navigate(){const token=++navToken;const raw=location.hash.slice(1)||'collections',next=canonicalRoute(raw);if(next!==raw){history.replaceState(null,'',`#${next}`)}if(next===route)return;const transition=pendingPage?.route===next?pendingPage:null;const edge=transition?.edge??null;pendingPage=null;releaseReader();sheetType='';selectedWord='';route=next;const [path,q='']=route.split('?'),parts=partsOf(path),type=parts[0];try{if(type==='read'){browseToggle(true);main.innerHTML='<p class="loading">Opening text…</p>';const id=parts.length>2?parts[2]:parts[1],t=await getText(id);if(token!==navToken)return;const pos=initialReaderPage(t.sections.length,positions[id],edge);const back=safeBrowse(new URLSearchParams(q).get('from')||lastBrowse);reader={text:t,pos,back,record:null,pendingSeek:null};const recording=allRecordings()[0];if(recording)await startListening(recording.id,Boolean(transition?.autoplay),Boolean(transition?.autoplay));else renderReader()}else{lastBrowse=route;browseToggle(false,type);if(type==='sutta')showSutta(parts);else if(type==='collections')showCollections(parts);else if(type==='favourite')showFavourite();else{location.hash='#sutta';return}}window.scrollTo({top:0,behavior:'instant'})}catch(e){main.innerHTML=`<p class="empty">${esc(e.message)} <a href="#collections">Return to library</a></p>`}}
main.addEventListener('click',async event=>{const b=event.target.closest('button');if(event.target.id==='sheet-backdrop'){closeSheet();return}if(!b)return;if(b.dataset.collectionFav){const id=b.dataset.collectionFav;favCollections.has(id)?favCollections.delete(id):favCollections.add(id);save('favourite-collections',[...favCollections]);showCollections(partsOf(route));return}if(!reader&&!['options','close-sheet','translate','smaller','larger','theme','follow','offline-download','reload-app','offline-clear'].includes(b.dataset.action))return;if(b.dataset.word){showWord(b.dataset.word,b.dataset.occurrence);return}if(b.dataset.record){await startListening(b.dataset.record,!audio.paused);return}switch(b.dataset.action){case'favourite':{const id=reader.text.id;favs.has(id)?favs.delete(id):favs.add(id);save('favourites',[...favs]);b.classList.toggle('faved',favs.has(id));b.textContent=favs.has(id)?'★':'☆';b.setAttribute('aria-pressed',favs.has(id));b.setAttribute('aria-label',favs.has(id)?'Remove text from favourite':'Favourite text');break}case'options':if(sheetType==='options')closeSheet();else showOptions();break;case'close-sheet':closeSheet();break;case'offline-download':await downloadOffline();break;case'reload-app':await reloadApp();break;case'offline-clear':await clearOfflineAudio();break;case'prev':setPage(reader.pos-1);break;case'next':setPage(reader.pos+1);break;case'jump':showJump();break;case'translate':prefs.english=!showEnglish();prefSave();updateReadingText();b.setAttribute('aria-checked',String(showEnglish()));break;case'smaller':case'larger':prefs.size=Math.max(18,Math.min(34,(Number(prefs.size)||25)+(b.dataset.action==='larger'?2:-2)));theme();prefSave();break;case'theme':prefs.theme=isDark()?'light':'dark';prefSave();theme();b.setAttribute('aria-checked',String(isDark()));break;case'choose-recording':recordingsMenu();break;case'follow':prefs.follow=!prefs.follow;prefSave();b.setAttribute('aria-checked',String(prefs.follow));syncAudio();break;case'speed':{const speeds=[.75,1,1.25,1.5];prefs.speed=speeds[(speeds.indexOf(prefs.speed)+1)%speeds.length];audio.defaultPlaybackRate=prefs.speed;audio.playbackRate=prefs.speed;prefSave();b.textContent=`${prefs.speed}×`;b.setAttribute('aria-label',`Playback speed ${prefs.speed} times`);break}case'repeat-cycle':await cycleRepeat();break;case'restart':await restartRecording();break;case'end':await endRecording();break;case'toggle-play':if(audio.paused)try{reader.jumpedToEnd=false;await audio.play()}catch{message('Unable to play this recording.')}else audio.pause();break;}});
function alignSeek(){if(!reader?.record)return;reader.scrubbing=false;if(prefs.follow){const id=sectionAtTime(activePart(),audio.currentTime),i=reader.text.sections.findIndex(s=>s.id===id);if(i>=0&&i!==reader.pos){setPage(i,false);return}}syncAudio()}
main.addEventListener('change',e=>{if(!reader)return;if(e.target.id==='jump-select'){const v=Number(e.target.value);if(v===reader.pos)closeSheet();else setPage(v)}else if(e.target.id==='seek'){alignSeek()}});
main.addEventListener('input',e=>{if(e.target.id==='seek'&&reader?.record&&Number.isFinite(audio.duration)){reader.scrubbing=true;reader.jumpedToEnd=false;audio.currentTime=Number(e.target.value);$('audio-now').textContent=fmt(audio.currentTime)}});
main.addEventListener('pointercancel',e=>{if(e.target.id==='seek')alignSeek()});
let touch=null;main.addEventListener('touchstart',e=>{if(reader&&e.target.closest('#reading-space')&&e.touches.length===1)touch={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});main.addEventListener('touchend',e=>{if(!touch||!reader)return;const point=e.changedTouches[0],dx=point.clientX-touch.x,dy=point.clientY-touch.y;touch=null;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.5)setPage(reader.pos+(dx<0?1:-1))},{passive:true});window.addEventListener('keydown',e=>{if(!reader||['INPUT','SELECT','BUTTON','TEXTAREA'].includes(document.activeElement.tagName))return;if(e.key==='ArrowLeft')setPage(reader.pos-1);if(e.key==='ArrowRight')setPage(reader.pos+1);if(e.key==='Escape')closeSheet()});window.addEventListener('hashchange',navigate);$('library-options').addEventListener('click',()=>{if(!db.index)return;if(sheetType==='options'&&$('sheet')&&!$('sheet').hidden)closeSheet();else showOptions()});
async function loadDpd(){const root='content/word-guide/';const get=async path=>{const r=await fetch(root+path);if(!r.ok)throw Error('Unable to load dictionary');return r.json()};const index=await get('dpd-index.json');const shards=await Promise.all(index.shards.map(get));for(const shard of shards){for(const [word,data] of Object.entries(shard.forms))db.dpd.set(word,data);for(const [id,data] of Object.entries(shard.entries))db.headwords.set(id,data)}}
async function init(){try{const [index,dict]=await Promise.all([fetch('content/index.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Unable to read the library index');return r.json()}),fetch('content/word-guide/words.json').then(r=>r.json()).catch(()=>({items:[]})),loadDpd().catch(e=>console.warn(e))]);db.index=index;for(const t of Object.values(index.collections).flat())db.meta.set(t.id,t);for(const c of index.compilations??[])db.compilations.set(c.id,c);for(const d of dict.items??[])db.words.set(normalize(d.word),d);await navigate();if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){main.innerHTML=`<p class="empty">Unable to open Pali Sutta. ${esc(e.message)}</p>`}}init();
