const $ = id => document.getElementById(id);
const {chapters,last} = book;
const first = chapters[0][0];
const paper = $('paper'), viewport = $('viewport'), dialog = document.querySelector('dialog');
const narrow = matchMedia('(max-width:740px)');
const storageKey = location.pathname + ':manga';
let saved;
try { saved = Number(localStorage.getItem(storageKey)); } catch {}
let page, start, end, zoom = 1, spread = !narrow.matches, manual = false;
const chapterIndex = p => chapters.findLastIndex(([n]) => p >= n);
const chapterEnd = i => chapters[i+1] ? chapters[i+1][0]-1 : last;
const hashPage = () => Number(location.hash.match(/^#p(\d+)$/)?.[1]);
const valid = p => Number.isInteger(p) && p>=first && p<=last;
const source = p => 'pages/'+p+'.jpg';
$('total').textContent = last;
$('count').textContent = '全'+(last-first+1)+'ページ';
$('seek').min = first;
$('seek').max = last;
document.querySelectorAll('button svg').forEach(icon => icon.setAttribute('viewBox','0 0 24 24'));

function size(value=zoom){
  const w=viewport.clientWidth, h=viewport.clientHeight;
  const small=narrow.matches && innerHeight>500;
  const x=(viewport.scrollLeft+w/2)/Math.max(w,paper.offsetWidth);
  const y=(viewport.scrollTop+h/2)/Math.max(h,paper.offsetHeight);
  paper.classList.toggle("large",value>1);
  zoom=Math.max(1,Math.min(3,value));
  const ratio=(end-start+1)*2/3;
  const height=Math.min(h-(small?0:40),(w-(small?0:Math.max(148,w*.18)))/ratio)*zoom;
  paper.style.height=height+'px';
  paper.style.width=height*ratio+'px';
  viewport.scrollLeft=x*paper.offsetWidth-w/2;
  viewport.scrollTop=y*height-h/2;
  $('scale').textContent=Math.round(zoom*100)+'%';
  $('minus').disabled=zoom===1;
  $('plus').disabled=zoom===3;
}
function render(p){
  if(!valid(p))return;
  page=p;
  const i=chapterIndex(p), [base,title]=chapters[i];
  start=spread?p-(p-base)%2:p;
  end=Math.min(start+Number(spread),chapterEnd(i));
  $('chapter').textContent=title;
  $('prev').disabled=start===first;
  $('next').ariaLabel=end===last?'最初から読む':'次のページ';
  $('next').title=$('next').ariaLabel;
  $('next').querySelector('path').setAttribute('d',end===last?'M4 10a8 8 0 1 1 1 7M4 4v6h6':'M15 5l-7 7 7 7');
  $('number').textContent=start===end?start:start+'〜'+end;
  $('one').setAttribute('aria-pressed',!spread);
  $('two').setAttribute('aria-pressed',spread);
  $('seek').value=p;
  $('seek').style.setProperty('--p',100*(p-first)/Math.max(1,last-first)+'%');
  $('seek').setAttribute('aria-valuetext',title+' '+p+'ページ');
  paper.replaceChildren();
  for(let n=start;n<=end;n++){
    const img=new Image();
    img.alt=title+' '+n+'ページ。'+(book.descriptions?.[n]||'');
    img.draggable=false;
    img.onerror=()=>{img.alt=n+'ページを読み込めませんでした。再試行';img.onclick=e=>{e.stopPropagation();render(page)}};
    img.src=source(n);
    paper.append(img);
  }
  size(1);
  if(end<last){const next=new Image();next.fetchPriority='low';next.src=source(end+1)}
  try{localStorage.setItem(storageKey,p)}catch{}
  history.replaceState(null,'','#p'+p);
}
const next=()=>render(end===last?first:end+1);
const prev=()=>render(start-1);
$('next').onclick=next;
$('prev').onclick=prev;
$('one').onclick=$('two').onclick=e=>{
  manual=true;
  spread=e.currentTarget===$('two');
  render(page);
};
narrow.onchange=()=>{if(!manual){spread=!narrow.matches;render(page)}};
$('seek').oninput=e=>render(+e.target.value);
$('plus').onclick=()=>size(zoom+.5);
$('minus').onclick=()=>size(zoom-.5);
$('scale').onclick=()=>size(1);
new ResizeObserver(()=>size()).observe(viewport);
window.onhashchange=()=>{if(valid(hashPage())) render(hashPage())};
if(!document.fullscreenEnabled)$('full').hidden=true;
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
document.onfullscreenchange=()=>$('full').setAttribute('aria-pressed',!!document.fullscreenElement);

let touch,ignoreClick=false,drag;
paper.onpointerdown=e=>{
  if(e.pointerType==='mouse'){
    ignoreClick=false;
    if(zoom>1){
      drag=[e.clientX,e.clientY,viewport.scrollLeft,viewport.scrollTop];
      e.target.setPointerCapture(e.pointerId);
    }
  }
};
paper.onpointermove=e=>{
  if(!drag)return;
  const [x,y,left,top]=drag;
  if(Math.hypot(x-e.clientX,y-e.clientY)>4)ignoreClick=true;
  viewport.scrollTo(left+x-e.clientX,top+y-e.clientY);
};
paper.onpointerup=paper.onpointercancel=()=>drag=null;
viewport.addEventListener('touchstart',e=>{
  touch=e.touches.length===1 && zoom===1 && visualViewport.scale===1 ? e.touches[0]:null;
  ignoreClick=e.touches.length>1;
},{passive:true});
viewport.addEventListener('touchend',e=>{
  if(!touch)return;
  const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
  touch=null;
  ignoreClick=Math.hypot(dx,dy)>12;
  if(Math.abs(dx)>45 && Math.abs(dx)>1.4*Math.abs(dy)){
    if(dx>0 && end<last)next();
    if(dx<0)prev();
  }
});
paper.onclick=e=>{
  if(ignoreClick && e.detail){ignoreClick=false;return}
  if(zoom>1){size(1);return}
  const rect=paper.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width;
  if(x<.28 && end<last)next();
  else if(x>.72)prev();
  else size(2);
};
chapters.forEach(([n,title],i)=>$('jump').add(new Option(title+'　'+n+'〜'+chapterEnd(i)+'ページ',i)));
function thumbnails(i){
  $('grid').replaceChildren();
  for(let n=chapters[i][0];n<=chapterEnd(i);n++){
    const button=document.createElement('button'),img=new Image();
    img.loading='lazy';
    img.alt='';
    img.src='thumbs/'+n+'.jpg';
    button.append(img,String(n));
    button.ariaLabel=n+'ページ';
    if(n>=start && n<=end)button.setAttribute('aria-current','true');
    button.onclick=()=>{dialog.close();render(n)};
    $('grid').append(button);
  }
  $('grid').scrollTop=0;
  $('grid').querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
}
$('list').onclick=()=>{
  dialog.showModal();
  $('jump').value=chapterIndex(page);
  thumbnails(chapterIndex(page));
};
$('jump').onchange=e=>thumbnails(+e.target.value);
$('closeList').onclick=()=>dialog.close();
document.onkeydown=e=>{
  if(dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.target===$('seek'))return;
  const actions={ArrowLeft:next,ArrowRight:prev,Home:()=>render(first),End:()=>render(last),'+':()=>size(zoom+.5),'-':()=>size(zoom-.5),Escape:()=>size(1)};
  if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]()}
};
render(valid(hashPage())?hashPage():valid(saved)?saved:first);
