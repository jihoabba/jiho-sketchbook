'use strict';
// All sticker images are drawn locally. Stable shape names are stored with each placement.
const shapes={
  heart:['하트','#ff769b','#f23760','M50 86C43 80 10 59 10 35C10 12 38 6 50 26C62 6 90 12 90 35C90 59 57 80 50 86Z','M22 35Q23 25 33 25'],
  square:['네모','#65d2ff','#4583f0','M25 13H75Q87 13 87 25V75Q87 87 75 87H25Q13 87 13 75V25Q13 13 25 13Z','M23 36V28Q23 23 28 23H38'],
  star:['별','#ffe967','#ffad21','M46 13Q50 5 54 13L65 34L87 37Q96 38 89 46L73 61L77 83Q78 92 70 87L50 77L30 87Q22 92 23 83L27 61L11 46Q4 38 13 37L35 34Z','M42 43L50 27'],
  circle:['동그라미','#a8e968','#38b986','M50 11A39 39 0 1 1 50 89A39 39 0 1 1 50 11Z','M25 37Q30 27 41 23'],
  flower:['꽃','#e19aff','#a366ed','M35 28C34 1 66 1 65 28C90 13 104 46 76 51C104 59 85 88 65 73C66 99 34 99 35 73C15 88 -4 59 24 51C-4 46 10 13 35 28Z','M44 23Q44 17 50 17'],
  triangle:['세모','#ffb862','#ff7436','M43 17Q50 4 57 17L89 74Q95 85 82 85H18Q5 85 11 74Z','M34 53L46 32'],
  moon:['달','#a1afff','#6365de','M65 14C50 31 60 60 84 60Q93 60 87 70A41 41 0 1 1 60 10Q69 11 65 14Z','M23 42Q26 29 40 23'],
  smile:['웃는 얼굴','#fff17b','#ffc431','M50 11A39 39 0 1 1 50 89A39 39 0 1 1 50 11Z','M26 31Q31 24 40 22']
};
function stickerImage(id){
  if(stickerArt.has(id))return stickerArt.get(id);
  const [,top,bottom,outline,glint]=shapes[id];
  const c=canvas(320,320), x=c.getContext('2d'), path=new Path2D(outline);
  x.scale(3.2,3.2);
  x.lineJoin=x.lineCap='round';
  x.lineWidth=10;x.strokeStyle='#70402e40';x.translate(0,1.8);x.stroke(path);x.translate(0,-1.8);
  x.strokeStyle='#fff';x.stroke(path);
  const gradient=x.createLinearGradient(25,10,60,90);
  gradient.addColorStop(0,top);gradient.addColorStop(1,bottom);
  x.fillStyle=gradient;x.fill(path);
  x.lineWidth=2.3;x.strokeStyle='#712f273d';x.stroke(path);
  x.lineWidth=5;x.strokeStyle='#ffffffa8';x.stroke(new Path2D(glint));
  if(id==='flower'){
    x.fillStyle='#ffda52';x.beginPath();x.arc(50,50,15,0,Math.PI*2);x.fill();
  }
  if(id==='smile'){
    x.fillStyle=x.strokeStyle='#653831';
    for(const a of [37,63]){x.beginPath();x.ellipse(a,43,3.5,6,0,0,Math.PI*2);x.fill()}
    x.stroke(new Path2D('M34 59Q50 80 66 59'));
  }
  stickerArt.set(id,c);
  return c;
}
function stickerCopy(id){
  const c=canvas(200,200);
  c.getContext('2d').drawImage(stickerImage(id),0,0,200,200);
  return c;
}
function chooseSticker(id){
  sticker=id;
  stickerButton.querySelector('canvas')?.remove();
  stickerButton.setAttribute('aria-pressed',String(!!id));
  if(!id)return;
  stickerButton.append(stickerCopy(id));
  erase=false;
  for(const b of [...$('colors').children,$('eraser')])b.setAttribute('aria-pressed','false');
}
stickerButton.onclick=()=>{
  if(active||!ready)return;
  dialog('어떤 스티커를 붙일까?','<div id="shapes"></div><div class="row" id="stickerSizes"></div><p>모양을 고르고 도화지에 톡! 색칠할 땐 크레파스를 골라요.</p>');
  for(const [id,[name]] of Object.entries(shapes)){
    const b=document.createElement('button');
    b.setAttribute('aria-label',name);b.title=name;
    b.setAttribute('aria-pressed',String(id===sticker));
    b.append(stickerCopy(id));
    b.onclick=()=>{chooseSticker(id);popup.close()};
    $('shapes').append(b);
  }
  const sizes=$('stickerSizes');
  ['작게','보통','크게'].forEach((name,i)=>{
    const b=document.createElement('button');
    b.className='action';b.textContent=name;
    b.onclick=()=>{stickerSize=i;sync()};
    sizes.append(b);
  });
  function sync(){
    [...sizes.children].forEach((b,i)=>{
      b.classList.toggle('primary',stickerSize===i);
      b.setAttribute('aria-pressed',String(stickerSize===i));
    });
  }
  sync();
};
// Keep the outline and paint layers intact even when a sticker is peeled off.
function drawSticker(s){
  decals.getContext('2d').drawImage(stickerImage(s.sticker),s.x-s.width/2,s.y-s.width/2,s.width,s.width);
}
function restoreStickers(){
  decals.getContext('2d').clearRect(0,0,decals.width,decals.height);
  for(const s of placed)drawSticker(s);
}
function positionSticker(e){
  const r=paint.getBoundingClientRect(),s=active.stroke,half=s.width/2;
  s.x=Math.min(paint.width-half,Math.max(half,(e.clientX-r.left)*paint.width/r.width));
  s.y=Math.min(paint.height-half,Math.max(half,(e.clientY-r.top)*paint.height/r.height));
  ghost.style.left=s.x/paint.width*100+'%';
  ghost.style.top=s.y/paint.height*100+'%';
}
function startSticker(e){
  const width=Math.round(Math.min(paint.width,paint.height)*[.085,.145,.235][stickerSize]);
  active={id:e.pointerId,type:e.pointerType,stroke:{sticker,width,points:[]}};
  ghost.width=ghost.height=320;
  ghost.getContext('2d').drawImage(stickerImage(sticker),0,0);
  ghost.style.width=width/paint.width*100+'%';
  ghost.style.height=width/paint.height*100+'%';
  positionSticker(e);ghost.hidden=false;
}
function peelSticker(e){
  const r=paint.getBoundingClientRect();
  const x=(e.clientX-r.left)*paint.width/r.width,y=(e.clientY-r.top)*paint.height/r.height;
  for(let i=placed.length-1;i>=0;i--){
    const s=placed[i],u=(x-s.x)/s.width+.5,v=(y-s.y)/s.width+.5;
    if(u<0||v<0||u>=1||v>=1)continue;
    if(!stickerImage(s.sticker).getContext('2d').getImageData(u*320,v*320,1,1).data[3])continue;
    strokes.push({peel:i,points:[]});future=[];
    placed.splice(i,1);restoreStickers();buttons();save();
    return true;
  }
  return false;
}
