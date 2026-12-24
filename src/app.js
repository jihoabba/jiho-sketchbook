const paint=$('paint'), lines=$('lines'), sample=$('sample'), surface=$('surface');
const ctx=paint.getContext('2d');
let size=Number(get('size'))||30, penOnly=get('pen')==='1', large=get('large')==='1';
let current, ready=false, turn=0, strokes=[], future=[], active=null, color=0, erase=false;
const decals=$('decals'), ghost=$('ghost'), stickerButton=$('stickers');
const stickerArt=new Map(), placed=[];
let sticker=null, stickerSize=1;
const rainbow=['#f94355','#ff9323','#ffcc19','#6abc45','#38bde6','#6667ed','#f569ac'];
pages.push(blank);
// Save only the child's marks in this browser. Keys include the outline revision.
const session=new Map();
// A clear is one undo step. Only marks after the last clear belong in storage.
const clearMark=Symbol('clear');
const visibleStrokes=()=>strokes.slice(strokes.lastIndexOf(clearMark)+1);
const database=new Promise(resolve=>{
  try {
    const request=indexedDB.open(base+'drawings',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('pages');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=request.onblocked=()=>resolve(null);
  }catch{resolve(null)}
});
const key=p=>p.id+'@'+p.revision;
async function loadDrawing(p){
  const k=key(p);
  if(session.has(k)) return session.get(k);
  const db=await database;
  if(!db) return [];
  return new Promise(resolve=>{
    try{
      const r=db.transaction('pages').objectStore('pages').get(k);
      r.onsuccess=()=>resolve(r.result||[]);
      r.onerror=()=>resolve([]);
    }catch{resolve([])}
  });
}
let warned=false;
function storageWarning(){
  if(!warned) toast('자동 저장이 어려워요. ✓ 버튼으로 그림을 내려받아 주세요.');
  warned=true;
}
async function save(){
  const k=key(current), data=visibleStrokes();
  session.set(k,data);
  const db=await database;
  if(!db) return storageWarning();
  try{
    const tx=db.transaction('pages','readwrite');
    tx.onabort=storageWarning;
    tx.objectStore('pages').put(data,k);
  }catch{storageWarning()}
}
function blit(c,im,side){
  const x=c.getContext('2d');
  x.clearRect(0,0,c.width,c.height);
  if(!im) return;
  const w=side?Math.floor(im.naturalWidth/2):im.naturalWidth,h=im.naturalHeight;
  const r=Math.min(c.width/w,c.height/h);
  x.imageSmoothingQuality='high';
  x.drawImage(im,side===2?im.naturalWidth-w:0,0,w,h,(c.width-w*r)/2,(c.height-h*r)/2,w*r,h*r);
}
function layout(){
  const solo=large||!current?.hasRef;
  $('book').classList.toggle('single',solo);
  $('view').disabled=!current?.hasRef;
  $('view').setAttribute('aria-pressed',String(solo));
  const label=solo?'두 쪽 보기':'도안만 보기';
  $('view').title=label; $('view').setAttribute('aria-label',label);
  $('view').querySelector('path').setAttribute('d',solo?'M6 4h20v24H6Z':'M16 7Q10 4 3 6v20q7-2 13 1 6-3 13-1V6q-7-2-13 1v20');
  $('fold').setAttribute('d',solo?'M11 11h10m-10 5h10m-10 5h6':'M7 12h5m-5 5h5m8-5h5m-5 5h5');
  for(const el of [surface,sample]){
    const page=el.parentElement;
    const pad=parseFloat(getComputedStyle(page).paddingLeft)*2;
    const scale=Math.min((page.clientWidth-pad)/paint.width,(page.clientHeight-pad)/paint.height);
    if(scale>0) {el.style.width=paint.width*scale+'px';el.style.height=paint.height*scale+'px'}
  }
}
new ResizeObserver(layout).observe($('book'));
function toggle(){if(!ready||!current.hasRef||active)return;large=!large;set('large',+large);layout()}
$('view').onclick=sample.onclick=toggle;
async function openPage(p){
  finish();ready=false;
  const t=++turn;
  try{
    const [art,reference,saved]=await Promise.all([
      p===blank?null:image(p.pair||p.line),
      p.color?image(p.color).catch(()=>null):null, loadDrawing(p)
    ]);
    if(turn!==t) return;
    current=p;
    p.hasRef=!!(p.pair||reference);
    if(p.color&&!reference)toast('채색 예시를 불러오지 못해 도안만 열었어요.');
    const ratio=art?art.naturalWidth/art.naturalHeight/(p.pair?2:1):1.4;
    for(const c of [lines,paint,sample,decals]){
      c.width=Math.max(1,Math.round(1440*Math.min(1,ratio)));
      c.height=Math.max(1,Math.round(1440*Math.min(1,1/ratio)));
    }
    blit(lines,art,p.pair?2:0);blit(sample,p.pair?art:reference,p.pair?1:0);
    strokes=saved.slice();future=[];set('last',p.id);
    layout();redraw();ready=true;
  }catch(err){
    if(turn!==t) return;
    toast('파일을 읽을 수 없어요. 다른 그림을 골라 주세요.');
    console.warn(err);
    if(current)ready=true;else openPage(blank);
  }
}
// The brush is made from a fixed wax grain. Replaying the same stroke looks identical.
const tips=new Map();
function tip(hue){
  if(tips.has(hue))return tips.get(hue);
  const c=canvas(96,96),x=c.getContext('2d');
  x.fillStyle=hue||'#000';x.fillRect(0,0,96,96);
  const im=x.getImageData(0,0,96,96);
  let seed=782;
  for(let j=0;j<96;j++)for(let i=0;i<96;i++){
    seed=(seed*16807)%2147483647;
    const radius=Math.hypot(i-47.5,j-47.5)/48;
    const alpha=hue?Math.min(1,(1-radius)*6)*(.14+.78*(seed/2147483647)**1.7):1;
    im.data[(j*96+i)*4+3]=radius>=1?0:255*alpha;
  }
  x.putImageData(im,0,0);tips.set(hue,c);return c;
}
function dab(s,x,y,d){
  const hue=s.eraser?null:s.color===colors.length-1?rainbow[Math.floor(d/(s.width*1.3))%rainbow.length]:colors[s.color][1];
  ctx.globalCompositeOperation=s.eraser?'destination-out':'source-over';
  const w=s.width;
  ctx.drawImage(tip(hue),x-w/2,y-w/2,w,w);
}
function segment(s,i,d){
  const a=s.points,x=a[i],y=a[i+1];
  if(!i){dab(s,x,y,0);dab(s,x,y,0);return 0}
  const dx=x-a[i-2],dy=y-a[i-1],len=Math.hypot(dx,dy);
  const n=Math.max(1,Math.ceil(len/(s.width*.13)));
  for(let k=1;k<=n;k++)dab(s,x-dx*(1-k/n),y-dy*(1-k/n),d+len*k/n);
  return d+len;
}
function buttons(){
  $('undo').disabled=!strokes.length;
  $('redo').disabled=!future.length;
  $('clear').disabled=!strokes.length||strokes[strokes.length-1]===clearMark;
}
function redraw(){
  ctx.clearRect(0,0,paint.width,paint.height);
  placed.length=0;
  for(const s of visibleStrokes()){
    if(s.sticker){placed.push(s);continue}
    if(s.peel!=null){placed.splice(s.peel,1);continue}
    let d=0;
    for(let i=0;i<s.points.length;i+=2)d=segment(s,i,d);
  }
  restoreStickers();buttons();
}
function addPoint(e){
  const r=paint.getBoundingClientRect(),s=active.stroke,a=s.points;
  const x=Math.round((e.clientX-r.left)*paint.width/r.width),y=Math.round((e.clientY-r.top)*paint.height/r.height);
  if(x===a[a.length-2]&&y===a[a.length-1])return;
  a.push(x,y);
  active.length=segment(s,a.length-2,active.length);
}
function finish(e){
  if(!active||(e?.pointerId!=null&&active.id!==e.pointerId))return;
  if(active.stroke.sticker){
    ghost.hidden=true;
    if(e?.type!=='pointerup'){active=null;return}
    positionSticker(e);placed.push(active.stroke);drawSticker(active.stroke);
  }else if(e?.type==='pointerup')addPoint(e);
  strokes.push(active.stroke);active=null;future=[];buttons();save();
}
paint.onpointerdown=e=>{
  if(!ready||e.button!==0||(penOnly&&e.pointerType==='touch'))return;
  if(active){if(e.pointerType==='pen'&&active.type==='touch')finish();else return}
  e.preventDefault();paint.setPointerCapture(e.pointerId);
  if(sticker)return startSticker(e);
  if(erase&&peelSticker(e))return;
  const width=(erase?Math.max(size*1.75,56):size)*Math.max(paint.width,paint.height)/640;
  active={id:e.pointerId,type:e.pointerType,length:0,stroke:{color,eraser:erase,width,points:[]}};
  addPoint(e);
};
paint.onpointermove=e=>{
  if(e.pointerId!==active?.id)return;
  if(active.stroke.sticker)return positionSticker(e);
  const points=e.getCoalescedEvents?.();
  if(points?.length)for(const p of points)addPoint(p);
  else addPoint(e);
};
paint.onpointerup=paint.onpointercancel=paint.onlostpointercapture=finish;
paint.oncontextmenu=e=>e.preventDefault();
window.addEventListener('pagehide',()=>finish());
document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()});
$('undo').onclick=()=>{if(!ready||active||!strokes.length)return;future.push(strokes.pop());redraw();save()};
$('redo').onclick=()=>{if(!ready||active||!future.length)return;strokes.push(future.pop());redraw();save()};
function select(n){
  chooseSticker(null);
  erase=n===-1;if(!erase)color=n;
  [...$('colors').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
  $('eraser').setAttribute('aria-pressed',String(erase));
}
for(const [i,[name,swatch]] of colors.entries()){
  const b=document.createElement('button');
  b.className='crayon';b.setAttribute('aria-label',name);b.title=name;
  b.style.setProperty('--c',swatch);b.innerHTML='<span class="wax"></span>';
  b.onclick=()=>select(i);$('colors').append(b);
}
$('eraser').onclick=()=>select(-1);select(0);
$('gallery').onclick=()=>{if(!active)showAlbum(pages,current,openPage,'무엇을 그릴까?')};
function options(){
  if(active||!ready)return;
  dialog('그리기 설정','<div class="row" id="widths"></div><div class="row"><button class="action" id="pen"></button></div><p>펜슬 전용을 켜면 손으로는 색칠되지 않아요.</p><div class="row"><button class="action warn" id="reset">이 그림 다시 그리기</button></div>');
  [14,30,55].forEach((w,i)=>{
    const b=document.createElement('button');b.className='action'+(size===w?' primary':'');
    b.textContent=['가는 선','보통 선','굵은 선'][i];
    b.onclick=()=>{size=w;set('size',w);popup.close()};$('widths').append(b);
  });
  $('pen').textContent='펜슬 전용 '+(penOnly?'켜짐':'꺼짐');
  $('pen').onclick=()=>{penOnly=!penOnly;set('pen',+penOnly);options()};
  $('reset').disabled=$('clear').disabled;
  $('reset').onclick=confirmClear;
}
function confirmClear(){
  if(active||!ready||$('clear').disabled)return;
  dialog('모두 지울까?','<p>지금 그림의 색과 스티커를 지워요. 다른 그림은 그대로 남아요.</p><div class="row"><button class="action" id="back">그대로 둘래</button><button class="action warn" id="yes">모두 지우기</button></div>');
  $('back').onclick=()=>popup.close();
  $('yes').onclick=()=>{
    strokes.push(clearMark);future=[];redraw();save();popup.close();
    toast('지웠어요. ↶ 버튼을 누르면 되돌릴 수 있어요.');
  };
}
$('clear').onclick=confirmClear;
$('settings').onclick=options;
$('done').onclick=()=>{
  if(active||!ready)return;
  const c=canvas(paint.width,paint.height),x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  x.drawImage(paint,0,0);x.globalCompositeOperation='multiply';x.drawImage(lines,0,0);
  x.globalCompositeOperation='source-over';x.drawImage(decals,0,0);
  const filename='지호-'+current.title+'.png';
  c.toBlob(blob=>{
    if(!blob){toast('그림을 저장하지 못했어요. 다시 시도해 주세요.');return}
    const url=URL.createObjectURL(blob);
    dialog('지호의 작품','<img id="preview" alt="완성한 그림"><div class="row" id="actions"><button class="action" id="again">더 그릴래</button><a class="action primary" id="download">그림 저장</a></div><p>아이패드에서는 그림을 길게 눌러 저장할 수도 있어요.</p>');
    popup.addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(url),4000),{once:true});
    $('preview').src=url;$('again').onclick=()=>popup.close();
    $('download').href=url;$('download').download=filename;
    if(navigator.canShare&&window.File){
      const file=new File([blob],filename,{type:'image/png'});
      if(navigator.canShare({files:[file]})){
        const share=document.createElement('button');
        share.className='action';share.textContent='공유';
        share.onclick=async()=>{
          try{await navigator.share({files:[file]})}
          catch(e){if(e.name!=='AbortError')$('heading').textContent='그림 저장을 눌러 주세요'}
        };
        $('actions').append(share);
      }
    }
  },'image/png');
};
openPage(pages.find(p=>p.id===get('last'))||pages[0]);
