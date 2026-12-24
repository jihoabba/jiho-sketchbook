'use strict';
const $=id=>document.getElementById(id);
const popup=$('popup'), panel=$('panel');
const base='jiho-v1:'+location.pathname.replace(/(?:puzzle|color|index)\.html$/, '')+':';
const get=k=>{try{return localStorage.getItem(base+k)}catch{return null}};
const set=(k,v)=>{try{localStorage.setItem(base+k,v)}catch{}};
const colors=[['빨강','#f54348'],['주황','#ff8725'],['노랑','#ffcf1d'],['초록','#75bd3a'],['하늘','#30bfec'],['파랑','#3666cf'],['보라','#9756d8'],['분홍','#ff72ae'],['갈색','#935332'],['검정','#393039'],['무지개','linear-gradient(145deg,#ef4858 18%,#ffa82a 19% 32%,#ffe044 33% 46%,#71c35c 47% 60%,#46b9fe 61% 73%,#8c51ce 74%)']];
const blank={id:'',title:'자유 그림',revision:'blank'};
let toastTimer;
function toast(msg){
  clearTimeout(toastTimer); $('toast').textContent=msg; $('toast').style.display='block';
  toastTimer=setTimeout(()=>$('toast').style.display='none',2700);
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function noise(){
  const c=canvas(140,140),x=c.getContext('2d'),img=x.createImageData(140,140);
  for(let i=0;i<img.data.length;i+=4){
    const v=Math.random()*256;
    img.data.set([v,v,v,255],i);
  }
  x.putImageData(img,0,0);document.body.style.setProperty('--noise','url('+c.toDataURL()+')');
}
noise();
function image(url){
  return new Promise((ok,fail)=>{
    const im=new Image();
    im.onload=()=>ok(im); im.onerror=()=>fail(new Error('그림을 열 수 없어요.'));
    im.src=url;
  })
}
function dialog(title,html){
  $('heading').textContent=title;panel.innerHTML=html;
  if(!popup.open)popup.showModal();
  popup.scrollTop=0;
}
$('close').onclick=()=>popup.close();
popup.onclick=e=>{if(e.target!==popup)return; const r=popup.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)popup.close()};
function showAlbum(items,selected,choose,title){
  dialog(title,'<div id="album"></div>');
  for(const p of items){
    const b=document.createElement('button');
    b.className='tile'+(p===selected?' current':'');
    if(p===blank)b.innerHTML='<div>＋</div>';
    else {
      const im=new Image();im.loading='lazy';im.alt='';im.src=p.color||p.pair||p.line;
      if(p.pair){im.style.objectFit='cover';im.style.objectPosition='left'}
      b.append(im);
    }
    b.append(document.createTextNode(p.title));
    b.onclick=()=>{popup.close();if(p!==selected)choose(p)};
    $('album').append(b);
  }
};
// Browser fullscreen is independent of the one/two-page layout.
const fullButton=$('fullscreen');
const inFullscreen=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
function syncFullscreen(){
  const on=inFullscreen();
  fullButton.title=on?'전체 화면 종료':'전체 화면';
  fullButton.setAttribute('aria-label',fullButton.title);
  fullButton.setAttribute('aria-pressed',String(on));
  fullButton.querySelector('path').setAttribute('d',on?
    'M4 12h8V4m8 0v8h8m0 8h-8v8m-8 0v-8H4':
    'M5 13V5h8m6 0h8v8m0 6v8h-8m-6 0H5v-8');

}
function fullscreenHelp(){
  if(inFullscreen())return;
  if(navigator.standalone||matchMedia('(display-mode: standalone)').matches){
    toast('이미 홈 화면에서 앱으로 열려 있어요.');
    return;
  }
  dialog('전체 화면을 열 수 없어요','<p>아이패드에서는 Safari 공유 메뉴에서 <b>홈 화면에 추가</b>를 선택해 주세요. 메뉴에 없으면 더 보기를 눌러 보세요.</p><p>‘웹 앱으로 열기’가 보이면 켜고 추가한 뒤, 홈 화면의 아이콘을 누르면 주소창 없이 열려요.</p>');
}
fullButton.onclick=async()=>{

  const root=document.documentElement;
  const exit=inFullscreen();
  const action=exit?(document.exitFullscreen||document.webkitExitFullscreen):
    (root.requestFullscreen||root.webkitRequestFullscreen);
  try{
    if(!action)throw new Error('Fullscreen unavailable');
    await action.call(exit?document:root);
  }catch{
    if(exit)toast('기기의 전체 화면 종료 버튼을 눌러 주세요.');
    else fullscreenHelp();
  }
};
for(const prefix of ['','webkit']){
  document.addEventListener(prefix+'fullscreenchange',syncFullscreen);
  document.addEventListener(prefix+'fullscreenerror',fullscreenHelp);
}
syncFullscreen();
