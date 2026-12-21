// Only finished coloring pages belong in images/. Paths are relative to that folder.
export function collect(files, warn=console.warn) {
  const groups=new Map()
  for(const path of files.slice().sort()){
    const name=path.normalize('NFC')
    if (name.split('/').some(part=>part.startsWith('.'))) continue
    if (!/\.(png|jpe?g|webp|svg)$/i.test(name)) continue
    const base=name.replace(/\.[^.]+$/,'')
    const suffix=base.match(/[-_.](color|colour|outline|line|bw|pair|spread|채색|도안|흑백|세트)$/i)
    const id=suffix?base.slice(0,-suffix[0].length):base
    const role=suffix?.[1].toLowerCase()
    if(!id || /[-_.](photo|original|원본)$/i.test(base)) continue
    const key=['pair','spread','세트'].includes(role)?'pair':
              ['color','colour','채색'].includes(role)?'color':'line'
    const g=groups.get(id)||{id,title:id.split('/').pop().replace(/[-_]/g,' ')}
    if(g[key]) warn('중복 도안, 첫 파일만 사용합니다. '+path)
    else g[key]=path
    groups.set(id,g)
  }
  return [...groups.values()].filter(g=>{
    if(g.line) delete g.pair
    if(g.pair) delete g.color
    if(g.pair||g.line) return true
    warn('흑백 도안이 없습니다. '+g.id)
    return false
  }).sort((a,b)=>a.id.localeCompare(b.id,'ko',{numeric:true}))
}
