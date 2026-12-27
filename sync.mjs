// Shared time-to-section logic; markers are ordered by the actual recording.
export function markerFor(record, sectionId) {
  return record?.markers?.find(marker => marker.sectionId === sectionId);
}
export function sectionAtTime(record, seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  let sectionId = null;
  for (const marker of record?.markers ?? []) {
    if (marker.start <= seconds) sectionId = marker.sectionId;
    else break;
  }
  return sectionId;
}
export function markerEnd(record, sectionId, duration) {
  const index = record?.markers?.findIndex(marker => marker.sectionId === sectionId) ?? -1;
  return index >= 0 ? record.markers[index + 1]?.start ?? duration : Infinity;
}
export function validateMarkers(markers, duration, sections) {
  const order = new Map(sections.map((section, index) => [section.id, index]));
  if ((duration != null && (!Number.isFinite(duration) || duration <= 0)) || !Array.isArray(markers)) return false;
  let priorTime = -1, priorSection = -1;
  for (const m of markers) {
    const pos = order.get(m.sectionId);
    if (pos == null || pos <= priorSection || !Number.isFinite(m.start) || m.start < 0 || (duration != null && m.start >= duration) || m.start <= priorTime) return false;
    priorTime = m.start; priorSection = pos;
  }
  return true;
}

// Collection paging uses the admin-defined order rather than individual reading history.
export function collectionNeighbor(textIds, currentId, direction) {
  if (!Array.isArray(textIds) || ![-1, 1].includes(direction)) return null;
  const index = textIds.indexOf(currentId);
  return index < 0 ? null : textIds[index + direction] ?? null;
}
export function initialReaderPage(sectionCount, savedPosition, edge) {
  const last = Math.max(0, sectionCount - 1);
  if (edge === 'first') return 0;
  if (edge === 'last') return last;
  return Math.min(last, Math.max(0, Math.trunc(Number(savedPosition) || 0)));
}

// CMS stores a timestamp beside the passage, not as an externally typed ID.
// Accept seconds or M:SS / H:MM:SS with an optional fraction.
export function parseTimestamp(value) {
  if(value == null || String(value).trim()==='') return null;
  const v=String(value).trim();
  if(/^\d+(?:\.\d+)?$/.test(v)) return Number(v);
  if(!/^\d+(?::[0-5]\d){1,2}(?:\.\d+)?$/.test(v)) return NaN;
  return v.split(':').reduce((total,unit)=>total*60+Number(unit),0);
}

// A new file on a passage starts an audio part; subsequent passages inherit it.
export function embeddedRecording(text) {
  const config=text.chantingAudio??{};
  if(!text.sections.some(section=>section.audioFile)) return null;
  const parts=[];
  let part=null;
  for(const section of text.sections){
    const file=section.audioFile;
    const start=parseTimestamp(section.audioTimestamp);
    if(file){
      part={audio:file,duration:section.audioDuration==null||section.audioDuration===''?null:Number(section.audioDuration),firstSectionId:section.id,lastSectionId:section.id,markers:[]};
      parts.push(part);
    }
    if(!part){
      if(start!==null)throw Error('Timestamp before first audio file at section '+section.number);
      continue;
    }
    part.lastSectionId=section.id;
    if(start!==null)part.markers.push({sectionId:section.id,start});
  }
  if(!parts.length)return null;
  return {id:config.id||text.id+'-chanting',textId:text.id,title:config.title||text.paliTitle,speaker:config.speaker||'',parts};
}
export function recordingParts(record,sections){
  if(!record)return [];
  return record.parts?.length?record.parts:[{audio:record.audio,duration:record.duration,firstSectionId:sections[0]?.id,lastSectionId:sections.at(-1)?.id,markers:record.markers??[]}];
}
export function partForSection(parts,sections,sectionId){
  const index=sections.findIndex(s=>s.id===sectionId);
  if(index<0)return -1;
  return parts.findIndex(part=>{
    const first=sections.findIndex(s=>s.id===part.firstSectionId);
    const last=sections.findIndex(s=>s.id===part.lastSectionId);
    return first>=0&&index>=first&&index<=last;
  });
}

// Migrate the previous boolean Repeat setting and resolve playback completion in priority order.
export function normalizeRepeatMode(value){return value===true||value==='page'?'page':value==='sutta'?'sutta':'off'}
// Skip the page-only mode when the current passage has no timestamp.
export function nextRepeatMode(value,hasPageMarker){
  const mode=normalizeRepeatMode(value);
  return mode==='off'?(hasPageMarker?'page':'sutta'):mode==='page'?'sutta':'off';
}
export function playbackCompletion({repeatMode,hasPageMarker,hasNextPart,hasNextText,jumpedToEnd}){
  if(jumpedToEnd)return 'stop';
  if(repeatMode==='page'&&hasPageMarker)return 'repeat-page';
  if(hasNextPart)return 'next-part';
  if(repeatMode==='sutta')return 'repeat-sutta';
  if(hasNextText)return 'next-text';
  return 'stop';
}

// A collection download includes every assigned same-site audio part, without duplicates.
// External streams continue to require a connection; never promise their offline availability.
export function offlineAudioPlan(index,collectionId,baseUrl){
 const scope=new URL('./',baseUrl),ids=collectionId?new Set(index?.compilations?.find(c=>c.id===collectionId)?.textIds??[]):null,local=new Set(),external=new Set();
 for(const r of index?.recordings??[]){if(ids&&!ids.has(r.textId))continue;for(const p of r.parts?.length?r.parts:[r]){
  if(!p.audio)continue;
  try{const url=new URL(/^https:\/\//i.test(p.audio)?p.audio:String(p.audio).replace(/^\/+/,''),scope);url.hash='';
   if(url.origin===scope.origin&&url.pathname.startsWith(scope.pathname))local.add(url.href);else external.add(url.href);
  }catch{}
 }} return {urls:[...local],external:[...external]};
}
