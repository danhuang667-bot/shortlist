'use strict'
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)], html=x=>String(x??'').replace(/[&"'<>]/g,c=>({'&':'&amp;','>':'&gt;','<':'&lt;',"'":'&#39;','"':'&quot;'}[c]))
const payload=JSON.parse($('#data').textContent),{images,project,revision}=payload
document.title='Shortlist · '+project
const levels=['夯','顶级','人上人','NPC','拉完了'], swatches=[['#ffebe9','#b13531'],['#fff0d8','#995713'],['#daf4e9','#117155'],['#e6eeff','#354e9b'],['#eeeaf5','#654f7c'],['#f2f2f6','#737783']]
const icon=(id,cl='')=>'<svg class="'+cl+'"><use href="#'+id+'"/></svg>'
const color=i=>'--wash:'+swatches[i][0]+';--color:'+swatches[i][1]
const sets={...payload.groups,X:'导入作品'},items=payload.items,storageKey='shortlist-2-'+revision,votes={up:'很不错',down:'不太行'}
let db=Object.create(null),cat=items[0]?.set||'X',pos=0,mode=payload.start||'single',view='tier',timer,storable=true,holding='',pending=null
const list=()=>items.filter(x=>x.set===cat),pick=()=>list()[pos],data=x=>db[x.id]||{score:null,vote:'',tier:'',tags:[],note:'',marks:[]}
let blindDB=Object.create(null),blindView=null
const arenas=Object.create(null),drafts=Object.create(null)
const asset=x=>x?.sex||x?.art||x?.url
const byId=id=>items.find(x=>x.id===id)
const rated=r=>r.score!=null||r.vote||r.tier||r.tags.length||r.note.trim()||r.marks.length
const done=x=>Boolean(rated(data(x)))
const count=()=>list().filter(done).length, pad=x=>String(x).padStart(2,'0')
function normalize(obj){
 const s=obj?.score
 return {marks:safeMarks(obj?.marks),score:typeof s==='number'&&isFinite(s)&&s>=0&&s<=100?Math.round(s*100)/100:null,vote:['up','down'].includes(obj?.vote)?obj.vote:'',tier:levels.includes(obj?.tier)?obj.tier:'',tags:Array.isArray(obj?.tags)?obj.tags.filter(v=>typeof v==='string').slice(0,20).map(t=>t.slice(0,50)):[],note:typeof obj?.note==='string'?obj.note.slice(0,1200):''}
}
const original=Object.create(null)
for(const x of items)if(x.seed){db[x.id]=normalize(x.seed);original[x.id]=JSON.stringify(db[x.id]);delete x.seed}
for(const [k,a] of Object.entries(payload.initialArenas||{}))if(Object.hasOwn(sets,k))arenas[k]=a
for(const [k,d] of Object.entries(payload.initialDrafts||{}))if(Object.hasOwn(sets,k)&&typeof d?.text==='string')drafts[k]={text:d.text.slice(0,1600),confirmed:false}
if(payload.initialBlind)blindDB=Object.assign(Object.create(null),payload.initialBlind)
try{const save=JSON.parse(localStorage.getItem(storageKey)||'{}')
 for(const [k,v] of Object.entries(save.records||{}))if(byId(k)||/^X[a-f0-9]{64}$/.test(k))db[k]=normalize(v)
 for(const key of Object.keys(sets)){if(save.arenas?.[key])arenas[key]=save.arenas[key];if(save.drafts?.[key])drafts[key]=save.drafts[key]}
 if(items.some(x=>x.set===save.cat))cat=save.cat
 if(save.blindDB)blindDB=Object.assign(Object.create(null),save.blindDB)
 if(['single','rank','duel','insights','blind'].includes(save.mode))mode=save.mode
 if(save.cat===cat&&list()[save.pos])pos=+save.pos
}catch{storable=false}
function store(){
 try{localStorage.setItem(storageKey,JSON.stringify({records:db,cat,pos,arenas,drafts,blindDB,mode}));storable=true}catch{storable=false}
}
function toast(msg){clearTimeout(timer);$('#notice').textContent=msg;timer=setTimeout(()=>$('#notice').textContent='',3400)}
function change(patch,x=pick()){
 db[x.id]={...data(x),...patch}
 if(!rated(db[x.id])&&!db[x.id].note)db[x.id]=normalize({})
 invalidate(x.set)
 store();sync(false)
}
function sync(refresh=true){
 if(!pick())return
 const x=pick(),a=data(x),n=count(),l=list().length
 $('#total').textContent='已评 '+n+' / '+l;$('#prog').max=l;$('#prog').value=n;$('#todo').disabled=n===l
 $('#saveState').textContent=storable?(done(x)?'已记在这台设备上 · 导出后可交给 Codex':'打分、赞踩、分档，任选一项即可'):'浏览器未保存，请及时导出反馈'
 if(refresh){$('#score').value=a.score==null?'':a.score.toFixed(2);$('#note').value=a.note}
 $('#range').value=a.score??0;$('#range').style.setProperty('--score',(a.score??0)+'%')
 for(const k of ['vote','tier','tag'])for(const el of all('aside [data-'+k+']'))el.setAttribute('aria-pressed',String(k==='tag'?a.tags.includes(el.dataset.tag):a[k]===el.dataset[k]))
 all('#strip button').forEach((b,i)=>{b.classList.toggle('marked',done(list()[i]));b.classList.toggle('active',i===pos);b.setAttribute('aria-current',String(i===pos))})
 $('[data-act="prev"]').disabled=pos===0
 $('[data-act="next"]').innerHTML=(pos+1===l?'查看本组排行':'下一项')+icon('next')
}
function bg(x){
 if(x.sex)return 'background-image:url('+images[x.sex]+');background-size:310% 207%;background-position:'+([1,50,99][x.index%3])+'% '+(x.index<3?1.5:98.5)+'%'
 return x.art?'background-image:url('+images[x.art]+')':x.url?'background-image:url('+x.url+')':''
}
function markdown(s){return html(s).split('\n').map(line=>{const m=line.match(/^(#{1,5})\s+(.+)/);if(m){const h=Math.min(4,m[1].length+1);return '<h'+h+'>'+m[2]+'</h'+h+'>'}return line.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/^[-*] /,'• ')}).join('\n')}
function media(x,full=false){
 const expand=full?'':'<button aria-label="放大预览" class="enlarge" data-act="expand">'+icon('zoom')+'</button>'
 if(x.file){
  const head=full?'':'<div class="dochead">'+html(x.name)+expand+'</div>'
  if(x.url)return head+'<div class="photo"><img alt="'+html(x.name)+'" src="'+x.url+'"></div>'
  if(x.type==='html')return head+'<iframe title="静态网页预览" referrerpolicy="no-referrer" sandbox=""></iframe>'
  return head+'<div class="document">'+(x.type==='md'?markdown(x.text):html(x.text))+'</div>'
 }
 const overlay=full?'':'<div class="count">'+pad(pos+1)+' / '+pad(list().length)+'</div>'+expand
 return overlay+(x.sex?'<div class="avatar"><div class="piece" role="img" aria-label="'+html(x.name)+'" style="'+bg(x)+'"></div></div>':'<div class="picture" style="'+bg(x)+'"></div>')
}
function docPreview(box,x){
 const f=box.querySelector('iframe');if(!f)return
 const doc=document.createElement('template')
 doc.innerHTML=x.text
 doc.content.querySelectorAll('script,meta,link,base,iframe,frame,object,embed,svg,form,template,noscript,video,audio').forEach(n=>n.remove())
 for(const e of doc.content.querySelectorAll('*'))for(const {name,value} of [...e.attributes])if(!['class','style','id','lang','dir','title','alt','colspan','rowspan','height','width'].includes(name)&&!(e.tagName==='IMG'&&name==='src'&&/^data:image\/(png|webp|jpeg|gif);base64,/i.test(value)))e.removeAttribute(name)
 f.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; img-src data:; style-src &#39;unsafe-inline&#39;; form-action &#39;none&#39;; base-uri &#39;none&#39;"><style>body{font:16px/1.7 sans-serif;padding:1em;overflow-wrap:anywhere}</style>'+doc.innerHTML
}
function show(){
 document.body.classList.remove('blindActive');$('#blind').hidden=mode!=='blind'
 if(!items.length)return emptyView()
 $('#empty').hidden=true;all('nav button, [data-act="report"]').forEach(b=>b.disabled=false)
 const l=list(),x=pick()
 if(!x){cat=items[0].set;pos=0;return show()}
 for(const [tab,sel] of Object.entries({single:'#view',rank:'#rank',blind:'#blind',duel:'#duels',insights:'#insights'}))if(mode!==tab)$(sel).replaceChildren()
 $('#group').innerHTML=Object.entries(sets).filter(([v])=>items.some(x=>x.set===v)).map(([v,title])=>'<option value="'+html(v)+'">'+html(title)+'</option>').join('')
 $('#group').value=cat;$('#duels').hidden=mode!=='duel';$('#insights').hidden=mode!=='insights';$('#tools2').hidden=mode!=='single';$('.progress').hidden=mode!=='single';$('.filters').hidden=false;$('#single').hidden=mode!=='single';$('#rank').hidden=mode!=='rank'
 all('nav button').forEach(b=>{b.classList.toggle('active',b.dataset.tab===mode);b.setAttribute('aria-pressed',String(b.dataset.tab===mode))})
 $('#serial').textContent='本组'+'  ·  '+(pos+1)+' / '+l.length
 const n=l.length;$('#strip').style.cssText='--cols:'+Math.min(20,n)+';--count:'+n
 $('#strip').innerHTML=l.map((z,i)=>'<button data-go="'+i+'" title="'+html(z.name)+'" aria-label="'+pad(i+1)+' '+html(z.name)+'">'+pad(i+1)+'</button>').join('')
 if(mode==='blind')renderBlind()
 else if(mode==='rank')board()
 else if(mode==='duel')renderArena()
 else if(mode==='insights')renderInsights()
 else{
  $('#tools2').innerHTML='<button class="annotate" data-act="marks">'+icon('pin')+'局部批注'+(data(x).marks.length?' · '+data(x).marks.length:'')+'</button>'
  const target=$('#view');target.innerHTML=media(x)+(x.file?'':'<div class="copy"><h1>'+html(x.name)+'<i>'+html(x.kind)+'</i></h1><p>'+html(x.effect)+'</p>'+(x.example?'<div class="example"><b>举个例子</b>'+html(x.example)+'</div>':'')+'</div>')
  docPreview(target,x)
 }
 $('#tiers').innerHTML=levels.map((v,i)=>'<button class="tier" style="'+color(i)+'" data-tier="'+v+'">'+v+'</button>').join('')
 const options=payload.tags?.[cat]||['保留','很有趣','看不懂','太普通','排版乱','需要重做']
 $('#tags').innerHTML=options.map(v=>'<button data-tag="'+html(v)+'">'+html(v)+'</button>').join('')
 sync()
 store()
 if(mode==='single' && $('#strip').scrollWidth>$('#strip').clientWidth){const active=$('#strip .active');$('#strip').scrollLeft+=active.getBoundingClientRect().left-$('#strip').getBoundingClientRect().left-$('#strip').clientWidth/2+active.clientWidth/2}
}
function go(i){if(!list()[i])return;pos=i;mode='single';show();store();if(window.innerWidth<=830)scrollTo(0,0)}
function chip(x,i,rank){
 const a=data(x),v=[a.tier,votes[a.vote],...(rank?[]:a.score!=null?[a.score.toFixed(2)]:[])].filter(Boolean).join(' · ')
 const style=bg(x),details=v||(!done(x)?'未评':'已留意见')
 return '<button class="chip" data-go="'+i+'" draggable="true" title="'+html([x.name,...a.tags,a.note].filter(Boolean).join(' · '))+'">'+(rank?'<b>'+rank+'</b>':'')+'<i class="cover" style="'+style+'">'+(style?'':html(x.type))+'</i><span>'+html(x.name)+'<small>'+html(details)+'</small></span>'+(rank?'<em>'+(a.score==null?'—':a.score.toFixed(2))+'</em>':'')+'</button>'
}
function board(){
 const l=list(),rank=$('#rank'), ratedOnly=l.filter(x=>data(x).score!=null)
 rank.innerHTML='<div class="row"><h2>'+(view==='tier'?'拖动换档，点击可重评':'有分数的排在前面')+'</h2><select id="order" aria-label="榜单排序"><option value="tier">从夯到拉</option><option value="score">按分数</option></select></div>'
 $('#order').value=view
 const order=(x,y)=>(data(y).score??-1)-(data(x).score??-1)
 if(view==='tier')rank.insertAdjacentHTML('beforeend',[...levels,''].map((tier,i)=>{
  const rows=l.filter(x=>data(x).tier===tier).sort(order)
  return '<div class="lane" data-lane="'+tier+'" style="'+color(i)+'"><strong>'+(tier||'未分档')+'</strong><div class="slots">'+(rows.map(x=>chip(x,l.indexOf(x))).join('')||'<small>拖到这里</small>')+'</div></div>'
 }).join(''))
 else rank.insertAdjacentHTML('beforeend','<div class="ranking">'+l.slice().sort(order).map((x,i)=>chip(x,l.indexOf(x),i<ratedOnly.length?1+ratedOnly.filter(y=>order(y,x)<0).length:'—')).join('')+'</div>')
}
const modal=$('#pop')
function pop(title,content,full=false){
 $('#popTitle').textContent=title;$('#inside').innerHTML=content;modal.classList.toggle('full',full)
 if(!modal.open)modal.showModal()
}
function download(name,s,type){
 const url=URL.createObjectURL(new Blob([s],{type})),a=document.createElement('a');a.href=url;a.download='Shortlist-'+name;a.click();setTimeout(()=>URL.revokeObjectURL(url),16000)
}
async function ingest(files){
 if(!files.length||$('#marks').open||document.body.classList.contains('blindActive'))return
 const msgs=[];let first=null,report
 for(const f of files){
  try{
   const ext=f.name.toLowerCase().split('.').pop()
   if(f.size>40*1024*1024)throw Error('文件超过 40 MiB')
   if(ext==='json'){if(report)throw Error('请每次只导入一份反馈');report=JSON.parse((await f.text()).replace(/^\uFEFF/,''));continue}
   const isImg=/^(png|webp|jpg|jpeg|bmp|gif|avif)$/.test(ext)
   if(!isImg&&!['md','txt','markdown','htm','html'].includes(ext))throw Error('该格式暂不支持')
   const hash=await crypto.subtle.digest('SHA-256',await f.arrayBuffer()),id='X'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
   if(first==null)first=id
   if(items.some(x=>x.id===id))continue
   invalidate('X')
   const x={id,set:'X',name:f.name,file:true,type:isImg?'图片':ext.startsWith('ht')?'html':ext==='txt'?'txt':'md'}
   if(isImg)x.url=URL.createObjectURL(f);else x.text=await f.text()
   items.push(x)
  }catch(e){msgs.push(f.name+' · '+e.message)}
 }
 modal.close()
 if(first){
  cat=byId(first).set;pos=list().findIndex(x=>x.id===first);blindView=null
  if(blindDB[cat]?.some?.(r=>!r.revealed&&hasBlindMedia(r,list()))){mode='blind';show()}else go(pos)
 }
 if(report)try{readReport(report)}catch(e){msgs.push(e.message)}
 if(msgs.length)toast(msgs.slice(0,3).join('，'))
}
function chooseScore(s){
 const v=s===''?null:Math.round(Math.max(0,Math.min(100,Number(s)))*100)/100
 change({score:v});return v
}
$('#range').oninput=e=>{$('#score').value=chooseScore(e.target.value).toFixed(2)}
$('#score').oninput=e=>{if(!e.target.validity.badInput)chooseScore(e.target.value)}
$('#score').onchange=e=>{const n=chooseScore(e.target.value);e.target.value=n==null?'':n.toFixed(2)}
$('#score').onblur=()=>sync()
$('#note').oninput=e=>change({note:e.target.value})
$('#group').onchange=e=>{cat=e.target.value;pos=0;blindView=null;show()}
$('#files').onchange=e=>{ingest([...e.target.files]);e.target.value=''}
$('#rank').onchange=e=>{view=e.target.value;board()}
$('#rank').ondragstart=e=>{const b=e.target.closest('[data-go]');if(!b)return;holding=b.dataset.go;e.dataTransfer.setData('text/plain',holding)}
document.addEventListener('dragover',e=>{e.preventDefault();const row=e.target.closest('[data-lane]');all('.over').forEach(r=>r.classList.remove('over'));if(row&&holding!=='')row.classList.add('over')})
document.addEventListener('dragend',()=>{holding='';all('.over').forEach(r=>r.classList.remove('over'))})
document.addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer.files.length)return ingest([...e.dataTransfer.files]);const row=e.target.closest('[data-lane]');if(row&&holding!==''){change({tier:row.dataset.lane},list()[+holding]);board()}holding=''})
document.addEventListener('keydown',e=>{if(!items.length||modal.open||$('#marks').open||mode!=='single'||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,textarea'))return
 if(e.key==='ArrowLeft')go(pos-1);if(e.key==='ArrowRight')go(pos+1)})
document.onclick=async e=>{
 const el=e.target.closest('button');if(!el)return
 const {act,tab,go:dest,tag,tier,vote}=el.dataset,x=pick(),a=x&&data(x)
 if(tab){if(mode!=='blind'||tab!=='blind')blindView=null;mode=tab;show();return}
 if(act==='marks')return editMarks(x)
 if(act==='report'&&!document.body.classList.contains('blindActive'))return feedbackMenu()
 if(dest!=null)return go(+dest)
 if(tag)return change({tags:a.tags.includes(tag)?a.tags.filter(z=>z!==tag):[...a.tags,tag]})
 if(tier)return change({tier:a.tier===tier?'':tier})
 if(vote)return change({vote:a.vote===vote?'':vote})
 switch(act){
 case 'clear': if(done(x)){if(data(x).marks.length&&!confirm('同时清空这项的打分和局部批注？'))return;db[x.id]=normalize({});invalidate(cat);show()}break
 case 'next':if(pos<list().length-1)go(pos+1);else{mode='rank';show();scrollTo(0,0)}break
 case 'prev':go(pos-1);break
 case 'todo':{const l=list();for(let n=1;n<=l.length;n++){const i=(pos+n)%l.length;if(!done(l[i])){go(i);break}}break}
 case 'load':pop('导入作品或反馈','<button data-act="files" class="drop">'+icon('load')+'选文件，或直接拖进窗口</button><p class="modalText">可多选图片、Markdown、TXT 和单文件 HTML。三视图可以作为一张图导入。网页仅显示静态内容，不运行脚本或加载外链。每个文件上限 40 MiB。</p><p class="modalText">作品只在本次打开时预览。浏览器会按内容记住分数，重新导入原文件即可继续。也可以载入导出的反馈 JSON。</p>');break
 case 'files':$('#files').click();break
 case 'close':modal.close();break
 case 'expand':pop(x.name,media(x,true),true);docPreview($('#inside'),x);break
 case 'json':download('打分反馈.json',JSON.stringify(pack(),null,2),'application/json');modal.close();break
 case 'md':download('打分意见.md',summary(),'text/markdown;charset=utf-8');modal.close();break
 case 'clip':try{await navigator.clipboard.writeText(summary());toast('已复制，可粘贴回对话');modal.close()}catch{pop('复制已评意见','<textarea readonly rows="10"></textarea>');$('#inside textarea').value=summary();$('#inside textarea').select()}break
 case 'merge':restoreReport();break
 }
}
