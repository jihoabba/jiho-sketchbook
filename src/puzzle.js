// One path per piece, in board coordinates. Neighbours traverse the same seam in reverse.
function jigsawPieces(count,side){
  const rows=Math.floor(Math.sqrt(count)),cols=count/rows;
  const w=side/cols,h=side/rows,unit=Math.min(w,h);
  return Array.from({length:count},(_,id)=>{
    const col=id%cols,row=Math.floor(id/cols),x=col*w,y=row*h;
    const path=new Path2D();
    path.moveTo(x,y);
    function edge(ax,ay,dx,dy,sign){
      const len=Math.hypot(dx,dy);
      const point=(u,v)=>[ax+dx/2+(u*dx-sign*v*dy)*unit/len,ay+dy/2+(u*dy+sign*v*dx)*unit/len];
      if(sign){
        path.lineTo(...point(-.18,0));
        path.bezierCurveTo(...point(-.035,0),...point(-.14,.08),...point(-.14,.15));
        path.bezierCurveTo(...point(-.14,.32),...point(.14,.32),...point(.14,.15));
        path.bezierCurveTo(...point(.14,.08),...point(.035,0),...point(.18,0));
      }
      path.lineTo(ax+dx,ay+dy);
    }
    const sign=(row+col)%2?1:-1;
    edge(x,y,w,0,row?sign:0);
    edge(x+w,y,0,h,col<cols-1?-sign:0);
    edge(x+w,y+h,-w,0,row<rows-1?sign:0);
    edge(x,y+h,0,-h,col?-sign:0);
    path.closePath();
    return {id,path,x:x+w/2,y:y+h/2,w,h,margin:.32*unit};
  });
}

;(()=>{
  const pictures=pages.filter(p=>p.pair||p.color);
  const board=$('board'),ctx=board.getContext('2d'),side=board.width;
  const source=canvas(side,side),tray=$('pieces'),moving=$('moving');
  const levels=[4,6,9,16,25],colorAlbum=$('gallery').onclick;
  let count=Number(get('pieces')),easy=get('easy')!=='0',hint=get('hint')!=='0';
  if(!levels.includes(count))count=4;
  let picture,parts=[],queue=[],selected=null,drag=null,request=0;
  const playing=()=>location.hash==='#puzzle';
  const stateKey=()=>JSON.stringify(['puzzle',picture.id,picture.revision,count,easy]);
  const remember=()=>set(stateKey(),JSON.stringify(queue));
  function reset(resume){
    cancelDrag();
    $('party').replaceChildren();
    parts=jigsawPieces(count,side);
    let saved;
    if(resume)try{saved=JSON.parse(get(stateKey()))}catch{}
    if(Array.isArray(saved)&&saved.length&&new Set(saved).size===saved.length&&saved.every(i=>Number.isInteger(i)&&parts[i])){
      queue=saved;
    }else{
      queue=parts.map(p=>p.id);
      for(let i=count-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [queue[i],queue[j]]=[queue[j],queue[i]];
      }
      if(easy)queue.length=Math.ceil(count/2);
    }
    remember();render();
  }
  function draw(){
    ctx.drawImage(source,0,0);
    if(!queue.length)return;
    ctx.lineWidth=4;ctx.strokeStyle='rgba(76,54,32,.3)';
    for(const p of parts){
      if(queue.includes(p.id)){
        ctx.fillStyle=hint?'rgba(255,255,255,.76)':'#fffdf6';
        ctx.fill(p.path);
      }
      ctx.stroke(p.path);
    }
    if(selected!==null&&easy){
      ctx.save();ctx.lineWidth=10;ctx.strokeStyle='#f5ae12';ctx.setLineDash([22,12]);
      ctx.stroke(parts[selected].path);ctx.restore();
    }
  }
  function pieceCanvas(c,p){
    c.width=Math.ceil(p.w+p.margin*2);c.height=Math.ceil(p.h+p.margin*2);
    const x=c.getContext('2d');
    x.translate(c.width/2-p.x,c.height/2-p.y);
    x.save();x.clip(p.path);x.drawImage(source,0,0);x.restore();
    x.strokeStyle='white';x.lineWidth=8;x.stroke(p.path);
    x.strokeStyle='#80553366';x.lineWidth=2;x.stroke(p.path);
  }
  function render(){
    selected=null;draw();
    $('score').textContent=(count-queue.length)+' / '+count;
    $('prize').hidden=!!queue.length;tray.hidden=!queue.length;
    $('easy').setAttribute('aria-pressed',String(easy));
    $('guide').setAttribute('aria-pressed',String(hint));
    [...$('levels').children].forEach(b=>b.setAttribute('aria-pressed',String(+b.textContent===count)));
    tray.replaceChildren();
    queue.slice(0,3).forEach((id,index)=>{
      const b=document.createElement('button'),c=document.createElement('canvas');
      b.setAttribute('aria-label',(index+1)+'번 퍼즐 조각');
      b.setAttribute('aria-pressed','false');
      pieceCanvas(c,parts[id]);b.append(c);tray.append(b);
      b.onpointerdown=e=>start(e,id,b);
      b.onpointermove=move;b.onpointerup=end;
      b.onlostpointercapture=b.onpointercancel=e=>{if(drag?.pointer===e.pointerId)cancelDrag()};
      b.onclick=e=>{if(e.detail===0&&!drag)pick(id,b)};
    });
  }
  function pick(id,b){
    selected=id;
    for(const el of tray.children)el.setAttribute('aria-pressed',String(el===b));
    draw();
  }
  function cancelDrag(){
    moving.hidden=true;drag=null;
  }
  function start(e,id,b){
    if(drag||e.button!==0||!e.isPrimary)return;
    e.preventDefault();b.setPointerCapture(e.pointerId);
    drag={pointer:e.pointerId,id,x:e.clientX,y:e.clientY,moved:false};
    pick(id,b);
  }
  function move(e){
    if(e.pointerId!==drag?.pointer)return;
    if(!drag.moved){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
      drag.moved=true;pieceCanvas(moving,parts[drag.id]);
      moving.style.width=moving.width*board.getBoundingClientRect().width/side+'px';
      moving.hidden=false;
    }
    moving.style.left=e.clientX+'px';moving.style.top=e.clientY+'px';
  }
  function end(e){
    if(e.pointerId!==drag?.pointer)return;
    const moved=drag.moved||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=6;
    cancelDrag();
    if(moved)drop(e);
  }
  function drop(e){
    if(selected===null||drag)return;
    const r=board.getBoundingClientRect(),p=parts[selected];
    const x=(e.clientX-r.left)*side/r.width,y=(e.clientY-r.top)*side/r.height;
    const tolerance=easy ? .59 : .45;
    if(!ctx.isPointInPath(p.path,x,y)&&(Math.abs(x-p.x)>p.w*tolerance||Math.abs(y-p.y)>p.h*tolerance)){
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        tray.querySelector('[aria-pressed=true]')?.animate?.([{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'none'}],180);
      return;
    }
    queue.splice(queue.indexOf(selected),1);
    remember();render();
    if(!queue.length)celebrate();
  }
  board.onclick=drop;
  function celebrate(){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    for(let i=0;i<55;i++){
      const bit=document.createElement('i');
      bit.style.left=Math.random()*96+'%';bit.style.animationDelay=Math.random()*.65+'s';
      bit.style.background=colors[i%8][1];bit.onanimationend=()=>bit.remove();
      $('party').append(bit);
    }
  }
  async function load(p){
    const token=++request;
    cancelDrag();
    try{
      const im=await image(p.pair||p.color);
      if(token!==request||!playing())return;
      picture=p;set('puzzlePic',p.id);
      const x=source.getContext('2d');
      x.fillStyle='#fff';x.fillRect(0,0,side,side);
      const w=p.pair?Math.floor(im.naturalWidth/2):im.naturalWidth,h=im.naturalHeight;
      const scale=Math.min(side/w,side/h);
      x.drawImage(im,0,0,w,h,(side-w*scale)/2,(side-h*scale)/2,w*scale,h*scale);
      $('mini').getContext('2d').drawImage(source,0,0,280,280);
      $('pictureName').textContent=p.title;
      reset(true);
    }catch(err){
      if(token!==request)return;
      toast('그림을 열지 못했어요. 다른 그림을 골라 주세요.');
      console.warn(err);
    }
  }
  for(const n of levels){
    const b=document.createElement('button');
    b.textContent=n;b.setAttribute('aria-label',n+'조각');
    b.onclick=()=>{if(!picture||n===count)return;count=n;set('pieces',n);reset(true)};
    $('levels').append(b);
  }
  $('reference').onclick=()=>{
    if(!picture||drag)return;
    dialog('완성 그림','<canvas id="fullPicture" width="900" height="900"></canvas>');
    $('heading').textContent=picture.title;
    $('fullPicture').getContext('2d').drawImage(source,0,0,900,900);
    $('fullPicture').onclick=()=>popup.close();
  };
  $('guide').onclick=()=>{
    if(!picture)return;
    hint=!hint;set('hint',+hint);$('guide').setAttribute('aria-pressed',String(hint));draw();
  };
  $('easy').onclick=()=>{if(picture){easy=!easy;set('easy',+easy);reset(true)}};
  $('restart').onclick=$('replay').onclick=()=>{if(picture)reset(false)};
  $('nextPic').onclick=()=>load(pictures[(pictures.indexOf(picture)+1)%pictures.length]);
  $('switchGame').onclick=()=>{if(!active)location.hash='puzzle'};
  $('backPaint').onclick=()=>{location.hash='color'};
  function route(){
    const game=playing()&&pictures.length>0;
    if(popup.open)popup.close();
    finish();cancelDrag();request++;
    document.body.classList.toggle('playing',game);
    document.title=game?'지호의 퍼즐놀이':'지호의 스케치북';
    $('gallery').onclick=game?()=>{if(!drag)showAlbum(pictures,picture,load,'어떤 퍼즐을 맞출까?')}:colorAlbum;
    if(game){
      const id=picture?.id||current?.id||get('puzzlePic')||get('last');
      load(pictures.find(p=>p.id===id)||pictures.find(p=>p.title==='두 돌 생일')||pictures[0]);
    }else requestAnimationFrame(layout);
  }
  $('switchGame').hidden=!pictures.length;
  window.addEventListener('hashchange',route);
  window.addEventListener('resize',cancelDrag);
  window.addEventListener('pagehide',cancelDrag);
  route();
})();
