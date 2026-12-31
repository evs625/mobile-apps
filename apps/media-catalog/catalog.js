const id = /^[\w-]{8,200}$/;
export function validate(data) {
  if (data?.version !== 1 || !Array.isArray(data.items)) throw Error('Choose a Media Catalog v1 JSON file.');
  const seen = new Set();
  for (const x of data.items) {
    if (!x || ![x.folder,x.file].every(v=>typeof v==='string' && id.test(v)) ||
      seen.has(x.folder) || !['video','still','record'].includes(x.kind) ||
      ![x.title,x.description,x.source,x.date,x.sourceId].every(v=>typeof v==='string') ||
      !/^\d{4}-\d{2}-\d{2}$/.test(x.date) || !Array.isArray(x.tags) ||
      x.tags.some(t=>typeof t!=='string') || !Number.isFinite(x.seconds) || x.seconds<0 ||
      typeof x.preview!=='string' || (x.kind==='record'||(x.kind==='video'&&x.pending===true) ? x.preview!=='' || x.frames!==0 :
        !/^UklGR[\w+/]+=*$/.test(x.preview) || x.frames!==(x.kind==='video'?4:1))) {
      throw Error('Invalid or duplicate entry. Your previous catalog is unchanged.');
    }
    seen.add(x.folder);
  }
  return data;
}

const norm = s=>s.normalize('NFKC').toLowerCase().replaceAll('ё','е');
export function select(items,{q='',source='',duration='',from='',until='',sort='new'}={}) {
  const terms=norm(q).split(/\s+/).filter(Boolean);
  return items.filter(x=>{
    if ((source && source!==x.source) || (from && x.date<from) || (until && x.date>until)) return false;
    const range=x.kind!=='video'?'other':x.seconds<30?'short':x.seconds<120?'medium':'long';
    if (duration && range!==duration) return false;
    const hay=norm([x.title,x.description,...x.tags,x.source,x.sourceId,x.date].join(' '));
    return terms.every(t=>hay.includes(t));
  }).sort((a,b)=>sort==='longest'?b.seconds-a.seconds:sort==='title'?a.title.localeCompare(b.title):
    (sort==='old'?1:-1)*a.date.localeCompare(b.date));
}
export function clock(value) {
  const s=Math.max(1,Math.round(value)), p=n=>String(n).padStart(2,'0');
  return (s>=3600?Math.floor(s/3600)+':'+p(Math.floor(s/60)%60):Math.floor(s/60))+':'+p(s%60);
}
export function link(x,folder=false) {
  return folder?'https://drive.google.com/drive/folders/'+x.folder:
    x.kind==='record'?'https://docs.google.com/document/d/'+x.file+'/edit':
    'https://drive.google.com/file/d/'+x.file+'/view';
}
