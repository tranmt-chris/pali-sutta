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
  if (!Number.isFinite(duration) || duration <= 0 || !Array.isArray(markers) || !markers.length) return false;
  let priorTime = -1, priorSection = -1;
  for (const m of markers) {
    const pos = order.get(m.sectionId);
    if (pos == null || pos <= priorSection || !Number.isFinite(m.start) || m.start < 0 || m.start >= duration || m.start <= priorTime) return false;
    priorTime = m.start; priorSection = pos;
  }
  return true;
}
