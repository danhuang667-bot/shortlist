function safeMarks(ms){
 if(!Array.isArray(ms))return []
 const list=[]
 for(const m of ms.slice(0,100)){
  if(typeof m?.note!=='string'||!m.note.trim())continue
  const note=m.note.trim().slice(0,600)
  if(m.type==='quote'&&typeof m.quote==='string'&&m.quote.trim()&&Number.isSafeInteger(m.start)&&m.start>=0)list.push({type:'quote',start:m.start,quote:m.quote.slice(0,800),note})
  if(m.type!=='region'||!Array.isArray(m.box)||m.box.length!==4)continue
  const [x,y,w,h]=m.box
  if(m.box.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&w>0&&h>0&&x+w<=1.00001&&y+h<=1.00001)list.push({type:'region',box:m.box.slice(),note})
 }
 return list
}
function markCaption(m){
 return m.type==='quote'?'“'+m.quote+'”':'图片 · 左、上、宽、高 '+m.box.map(v=>+(v*100).toFixed(1)+'%').join(' / ')
}
function editMarks(x){
 const panel=$('#marks'),hasImg=Boolean(asset(x)),source=x.file?x.text:[x.name,x.effect,x.example].filter(Boolean).join('\n\n')
 const entries=()=>data(x).marks
 let index=-1,active=null,medium=hasImg?'region':'quote',start=null,observer
 panel.innerHTML=`<div class="row"><strong>局部批注 · ${html(x.name)}</strong><button class="close" id="finish" aria-label="关闭批注">${icon('x')}</button></div>
 <div class="markGrid"><div class="markLeft"><div class="inline pickMedia" ${hasImg&&source?'':'hidden'}><button data-surface="region">图上框选</button><button data-surface="quote">划词批注</button></div><div id="workPad"></div></div>
 <div class="markRight"><b id="markTitle"></b><p class="modalText" id="markHint"></p>
 <textarea id="pinNote" aria-label="批注意见" maxlength="600" rows="4" placeholder="这里想怎么改？哪一处要保留？"></textarea><div class="inline"><button class="blue" id="pinSave">保存批注</button><button id="pinClear">重新选</button><button id="pinDelete">删除</button></div>
 <div id="pins"></div></div></div>`
 panel.showModal()
 const pad=$('#workPad'),note=$('#pinNote'),hint=$('#markHint')
 const say=()=>{hint.textContent=active?(active.type==='region'?'已框选，写下意见后保存。':markCaption(active)):(medium==='region'?'拖动框出要改的地方。点击图片可标一个小区域。':'用鼠标或手指选中一句话，再写意见。'+(x.type==='html'?'这里显示网页源码。':''))}
 function boxMarkup(box,i,current){
  const [l,t,w,h]=box.map(a=>a*100)
  return `<span class="pinRect${current?' current':''}" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%"><b>${i+1}</b></span>`
 }
 function boxes(){
  const c=$('#canvas2');if(!c)return
  c.innerHTML=entries().map((m,i)=>m.type==='region'&&i!==index?boxMarkup(m.box,i,false):'').join('')+(active?.type==='region'?boxMarkup(active.box,index<0?entries().length:index,true):'')
 }
 function resetTools(){
  $('#markTitle').textContent=index<0?'新批注':'修改批注 '+(index+1)
  $('#pinDelete').hidden=index<0
  $('#pins').innerHTML='<b>已保存 · '+entries().length+'</b>'+entries().map((m,i)=>`<button data-pin="${i}" aria-pressed="${index===i}"><small>${padNum(i)}　${m.type==='region'?'框选':html(markCaption(m))}</small>${html(m.note)}</button>`).join('')
  say()
 }
 function padNum(i){return String(i+1).padStart(2,'0')}
 function select(i=-1,target=medium){
  observer?.disconnect();hooks.abort();hooks=new AbortController()
  index=i;active=entries()[index]||null;medium=active?.type||target;note.value=active?.note||''
  all('[data-surface]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.surface===medium)))
  resetTools()
  if(medium==='quote'){
   pad.innerHTML='<div id="quoteSource" tabindex="0"></div>'
   const block=$('#quoteSource')
   block.textContent=source
   if(active){
    const {start:s,quote:q}=active
    if(source.slice(s,s+q.length)===q){
     block.replaceChildren(source.slice(0,s),Object.assign(document.createElement('mark'),{textContent:q}),source.slice(s+q.length))
     block.querySelector('mark').scrollIntoView({block:'nearest'})
    }else hint.textContent='原文有变，请核对选句。'+markCaption(active)
   }
   const capture=()=>{
    const sel=window.getSelection()
    if(!sel.rangeCount||sel.isCollapsed||!block.contains(sel.anchorNode)||!block.contains(sel.focusNode))return
    const range=sel.getRangeAt(0),pre=range.cloneRange()
    pre.selectNodeContents(block);pre.setEnd(range.startContainer,range.startOffset)
    const q=range.toString()
    if(!q.trim()||q.length>800){active=null;hint.textContent='请选择 1 到 800 个字。';return}
    active={type:'quote',start:pre.toString().length,quote:q};say()
   }
   block.onpointerup=block.onkeyup=capture
   document.addEventListener('selectionchange',capture,{signal:hooks.signal})
   return
  }
  pad.innerHTML='<div id="canvas2" style="'+bg(x)+'"></div>'
  const c=$('#canvas2')
  function fit(r){
   if(!c.isConnected)return
   const width=Math.min(pad.clientWidth,pad.clientHeight*r)
   c.style.width=width+'px';c.style.height=width/r+'px'
  }
  const im=new Image()
  im.onload=()=>{if(!c.isConnected)return;const r=x.sex?1:im.naturalWidth/im.naturalHeight;observer=new ResizeObserver(()=>fit(r));observer.observe(pad);fit(r)}
  im.onerror=()=>{if(c.isConnected)hint.textContent='图片加载失败，请检查文件。'}
  im.src=x.url||images[x.sex||x.art]
  const point=e=>{
   const b=c.getBoundingClientRect(),unit=v=>Math.min(1,Math.max(0,v))
   return [unit((e.clientX-b.left)/b.width),unit((e.clientY-b.top)/b.height)]
  }
  c.onpointerdown=e=>{if(e.button!==0||!e.isPrimary)return;e.preventDefault();start=point(e);c.setPointerCapture(e.pointerId)}
  c.onpointermove=e=>{
   if(!start||!c.hasPointerCapture(e.pointerId))return
   const end=point(e),len=start.map((v,j)=>Math.max(.045,Math.abs(v-end[j]))),corner=start.map((v,j)=>Math.min(1-len[j],Math.max(0,(v+end[j]-len[j])/2)))
   active={type:'region',box:[...corner,...len].map(v=>+v.toFixed(6))};boxes();say()
  }
  c.onpointerup=e=>{c.onpointermove(e);start=null}
  c.onpointercancel=()=>{start=null}
  boxes()
 }
 let hooks=new AbortController()
 function dirty(){return note.value.trim()!==(entries()[index]?.note??'').trim()}
 function canSwitch(){return !dirty()||confirm('这条批注还没有保存，放弃修改？')}
 panel.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.id==='pinSave'){
   if(!active){hint.textContent=medium==='region'?'请先框选图片上的位置。':'请先选中原文。';return}
   if(!note.value.trim()){hint.textContent='请写一句意见。';note.focus();return}
   if(index<0&&entries().length>=100){hint.textContent='每项最多 100 条批注。';return}
   const next=entries().slice(),m={...active,note:note.value.trim()}
   if(index<0)next.push(m);else next[index]=m
   change({marks:next},x);select();hint.textContent='已保存。可以继续批注或关闭。';return
  }
  if(b.id==='pinDelete'){if(confirm('删除这条批注？')){change({marks:entries().filter((_,i)=>i!==index)},x);select()}return}
  if(!canSwitch())return
  if(b.dataset.surface)select(-1,b.dataset.surface)
  if(b.dataset.pin!=null)select(+b.dataset.pin)
  if(b.id==='pinClear')select()
  if(b.id==='finish')panel.close()
 }
 panel.oncancel=e=>{if(!canSwitch())e.preventDefault()}
 panel.onclose=()=>{observer?.disconnect();hooks.abort();panel.replaceChildren();show()}
 select()
}
