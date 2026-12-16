// Blind Review keeps a second, independent score for each version in a round.
const blindStr=(v,n=600)=>typeof v==='string'?v.slice(0,n):''
const validPoints=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100?Math.round(v*100)/100:null
const blindLetter=i=>i<26?String.fromCharCode(i+65):String(i+1)
const blindDelta=(v,b)=>{const diff=Math.round(v*100)-Math.round(b*100);return (diff>0?'+':'')+(diff/100).toFixed(2)}
const blindStates={'fixed':'已解决','partial':'还差一点','open':'没解决'}
function shuffled(ids){
 const a=ids.slice(),v=new Uint32Array(1)
 for(let i=a.length-1;i>0;i--){
  const n=i+1,limit=Math.floor(4294967296/n)*n
  do crypto.getRandomValues(v);while(v[0]>=limit)
  const j=v[0]%n
  ;[a[j],a[i]]=[a[i],a[j]]
 }
 return a
}
function blindRound(value,members,allowDraft=false){
 const ids=new Set(members.map(x=>x.id))
 if(!value||!ids.has(value.base)||!Array.isArray(value.cards)||value.cards.length<2||value.cards.length>ids.size||!Array.isArray(value.criteria))throw Error('盲测缺少对应的原稿或改稿')
 const revealed=value.revealed===true
 if(!revealed&&!allowDraft)throw Error('只能导入已揭晓的盲测')
 const criteria=value.criteria.slice(0,140).map(c=>({label:blindStr(c?.label,1200),mark:safeMarks([c?.mark])[0]||null}))
 const cards=value.cards.map(c=>{
  if(!ids.delete(c?.id))throw Error('盲测作品缺失或重复')
  const score=validPoints(c.score)
  if(revealed&&score==null)throw Error('盲测分数缺失')
  return {id:c.id,score,note:blindStr(c.note),checks:criteria.map((_,i)=>revealed&&c.id!==value.base&&Object.hasOwn(blindStates,c.checks?.[i])?c.checks[i]:'')}
 })
 if(ids.has(value.base))throw Error('盲测缺少原稿')
 const focus=['auto','image','text'].includes(value.focus)?value.focus:'auto'
 return {base:value.base,criteria,cards,focus,revealed,prior:validPoints(value.prior),pos:Number.isInteger(value.pos)&&cards[value.pos]?value.pos:0,when:blindStr(value.when,32)}
}
function makeBlind(config){
 const base=byId(config.base),variants=config.variants||list().filter(x=>x.id!==config.base).map(x=>x.id)
 if(!base||!list().includes(base)||!variants.length)throw Error('请选一份原稿和至少一份改稿')
 const a=data(base),ids=[base.id,...variants],criteria=a.marks.map(mark=>({label:mark.note,mark:{...mark}}))
 if(config.notes!==false){
  if(a.note.trim())criteria.push({label:a.note.trim()})
  for(const tag of a.tags)criteria.push({label:'原稿标签 · '+tag})
 }
 for(const label of config.checks||[])if(typeof label==='string'&&label.trim())criteria.push({label:label.trim()})
 if(config.focus==='image'&&ids.some(id=>!asset(byId(id))))throw Error('只看图时，每个版本都需要图片。')
 if(config.focus==='text'&&ids.some(id=>{const x=byId(id);return !(x?.effect||x?.text)}))throw Error('只看文案时，每个版本都需要正文。')
 const cards=shuffled(ids).map(id=>({id,score:null}))
 return blindRound({base:base.id,focus:config.focus,prior:a.score,criteria,cards},list(),true)
}
function hasBlindMedia(r,itemsInGroup){
 const ids=new Set(itemsInGroup.map(x=>x.id))
 return Array.isArray(r?.cards)&&r.cards.every(c=>ids.has(c?.id))
}
function blindExport(){
 const out={}
 for(const k of new Set(items.map(x=>x.set))){
  if(!Array.isArray(blindDB[k]))continue
  const result=[]
  for(const raw of blindDB[k]){
   if(!raw?.revealed||!hasBlindMedia(raw,items.filter(x=>x.set===k)))continue
   const r=blindRound(raw,items.filter(x=>x.set===k))
   const base=r.cards.find(c=>c.id===r.base)
   result.push({...r,cards:r.cards.map((c,i)=>({...c,code:blindLetter(i),delta:+blindDelta(c.score,base.score),rank:r.cards.filter(z=>z.score>c.score).length+1}))})
  }
  if(result.length)out[k]=result
 }
 return out
}
function blindSummary(rounds){
 const lines=[]
 for(const [i,r] of (rounds||[]).entries()){
  lines.push('','### 改稿盲测 · 第 '+(i+1)+' 轮')
  for(const c of r.cards.slice().sort((a,b)=>a.rank-b.rank)){
   const diff=c.id===r.base?'原稿':(c.delta>0?'+':'')+c.delta.toFixed(2)
   lines.push('- '+c.code+'　'+byId(c.id).name+'　'+c.score.toFixed(2)+'（'+diff+'）'+(c.note?'　'+c.note:''))
   if(c.id!==r.base)r.criteria.forEach((q,i)=>lines.push('  - '+q.label+' · '+(blindStates[c.checks[i]]||'未核对')+(q.mark?'　'+markCaption(q.mark):'')))
  }
 }
 return lines
}
function blindLobby(root,history){
 const members=list(),last=history.at(-1)
 const base=last?.base||members[0].id
 const options=members.map((x,i)=>'<option value="'+i+'" '+(x.id===base?'selected':'')+'>'+html(x.name)+'</option>').join('')
 root.innerHTML=`<div class="blindSetup"><div><div class="bStamp">${icon('blind-eye')} BLIND REVIEW</div><h2>改完，真的更好了吗？</h2>
 <p>选一份原稿和几份改稿。系统会打乱顺序，隐藏文件名、旧分数和批注。全部评分后，再看哪一版进步最多。</p>
 <label for="blindBase">原稿</label><select id="blindBase">${options}</select>
 <label for="blindFocus">评审内容</label><select id="blindFocus"><option value="auto">图片与正文</option><option value="image">只看图片</option><option value="text">只看文案</option></select>
 <label for="blindChecks">揭晓后要核对什么</label><textarea rows="3" maxlength="1500" id="blindChecks" placeholder="每行写一项，例如「标题在手机上看得清吗？」"></textarea><small id="blindInherited"></small></div>
 <div><div class="row"><h3>参评改稿</h3><button class="link" data-br="invert">反选</button></div><div id="blindChoices"></div><p class="bSub">作品里的水印、自带标题仍会显示。开始前检查一下，别让版本名泄题。</p><button class="blue" id="startBlind" data-br="start">打乱顺序，开始盲测 ${icon('next')}</button><p role="alert" id="blindErr"></p></div></div>`
 const prior=()=>members[+$('#blindBase').value]
 function choices(){
  const a=data(prior())
  $('#blindInherited').textContent='自动带入原稿的 '+a.marks.length+' 条批注、'+a.tags.length+' 个标签'+(a.note.trim()?'和评语。':'。')
  $('#blindChoices').innerHTML=members.map((x,i)=>x===prior()?'':`<label><input type="checkbox" value="${i}" checked>${asset(x)?'<i style="'+bg(x)+'"></i>':''}<span>${html(x.name)}</span></label>`).join('')
  $('#startBlind').disabled=members.length<2
 }
 choices();$('#blindBase').onchange=choices
 root.querySelector('[data-br="invert"]').onclick=()=>all('#blindChoices input').forEach(el=>el.checked=!el.checked)
 $('#startBlind').onclick=()=>{
  try{
   const config={base:prior().id,variants:all('#blindChoices input:checked').map(el=>members[+el.value].id),checks:$('#blindChecks').value.split('\n').slice(0,18),focus:$('#blindFocus').value}
   blindDB[cat].push(makeBlind(config));blindView=null;show();scrollTo(0,0)
  }catch(e){$('#blindErr').textContent=e.message}
 }
}
function blindMedia(x,focus){
 const art=focus!=='text'&&asset(x)?`<div class="blindImage${x.sex?' tile':''}"><i style="${bg(x)}"></i></div>`:''
 if(focus==='image')return art
 if(x.file&&!x.url&&!x.effect){
  if(x.type==='html')return '<iframe title="匿名静态内容" referrerpolicy="no-referrer" sandbox=""></iframe>'
  return '<div class="bDoc">'+(x.type==='md'?markdown(x.text):html(x.text))+'</div>'
 }
 const copy=x.effect?`<div class="bWords"><p>${html(x.effect)}</p>${x.example?'<div>'+html(x.example)+'</div>':''}</div>`:''
 return art+copy
}
function blindJudge(root,r){
 document.body.classList.add('blindActive')
 const n=r.cards.length,i=r.pos,c=r.cards[i],x=byId(c.id)
 root.innerHTML=`<div class="blindHeader"><div class="bStamp">${icon('blind-eye')} 改稿盲测</div><span id="blindProgress"></span><button class="link" id="holdBlind">暂停并返回</button></div>
 <div class="bLayout"><div class="bPreview"><div class="row"><b>版本 ${blindLetter(i)}</b><button class="link" id="blindZoom">${icon('zoom')}放大</button></div><div class="bContent">${blindMedia(x,r.focus)}</div></div>
 <section class="bJudge"><div class="bSteps">${r.cards.map((_,j)=>'<button data-bstep="'+j+'" aria-current="'+(i===j)+'">'+blindLetter(j)+'</button>').join('')}</div>
 <h2>这版你打几分？</h2><div class="bScore"><input id="blindNumber" type="number" min="0" max="100" step="0.01" placeholder="—" aria-label="盲测评分" value="${c.score==null?'':c.score.toFixed(2)}"><span>/ 100</span></div><input id="blindRange" aria-label="拖动给当前版本打分" type="range" min="0" max="100" step=".01" value="${c.score??0}"><div class="scale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
 <label for="blindNote">第一印象 <small>选填</small></label><textarea id="blindNote" rows="3" maxlength="600" placeholder="最喜欢哪里？什么地方还可以改？">${html(c.note)}</textarea>
 <p class="bSub" id="blindHelp"></p><div class="bottom"><button id="bPrev" ${i?'':'disabled'}>上一版</button><button id="bNext" class="blue"></button></div></section></div>`
 docPreview(root,x)
 const field=$('#blindNumber'),slider=$('#blindRange')
 function refresh(){
  store()
  const completed=r.cards.filter(a=>a.score!=null).length
  $('#blindProgress').textContent='已评分 '+completed+' / '+n
  $('#bNext').textContent=completed===n?'揭晓结果':'下一版'
  $('#bNext').disabled=c.score==null
  $('#blindHelp').textContent=storable?'本轮单独计分。揭晓前可以来回改分，揭晓后锁定。':'暂时无法记住进度，请在当前页面完成盲测。'
  all('[data-bstep]').forEach((el,j)=>el.classList.toggle('scored',r.cards[j].score!=null))
 }
 function move(j){r.pos=j;show();scrollTo(0,0)}
 field.oninput=()=>{c.score=validPoints(field.valueAsNumber);slider.value=c.score??0;refresh();if(c.score==null&&field.value)$('#blindHelp').textContent='请填写 0 到 100 之间的分数。'}
 field.onblur=()=>{field.value=c.score==null?'':c.score.toFixed(2)}
 slider.oninput=()=>{c.score=validPoints(slider.valueAsNumber);field.value=c.score.toFixed(2);refresh()}
 $('#blindNote').oninput=e=>{c.note=e.target.value;store()}
 all('[data-bstep]').forEach(el=>el.onclick=()=>move(+el.dataset.bstep))
 $('#bPrev').onclick=()=>move(i-1)
 $('#bNext').onclick=()=>{
  if(c.score==null)return
  for(let j=1;j<n;j++){const target=(j+i)%n;if(r.cards[target].score==null)return move(target)}
  r.revealed=true;r.when=new Date().toISOString();blindView=null;invalidate(cat);show();scrollTo(0,0)
 }
 $('#holdBlind').onclick=()=>{if(confirm('将显示原作品名称。当前盲测会留在本机，再次进入「改稿盲测」即可继续。')){mode='single';show()}}
 $('#blindZoom').onclick=()=>{pop('版本 '+blindLetter(i),'<div class="bContent bFull">'+blindMedia(x,r.focus)+'</div>',true);docPreview($('#inside'),x)}
 refresh()
}
function inspectBlindMark(mark,x,y){
 const text=v=>v.file?(v.text||''):[v.name,v.effect,v.example].filter(Boolean).join('\n\n')
 function preview(v,isFirst){
  if(mark.type==='quote'){
   const s=text(v),start=mark.start,end=mark.start+mark.quote.length
   const fragment=isFirst&&s.slice(start,end)===mark.quote?html(s.slice(0,start))+'<mark>'+html(mark.quote)+'</mark>'+html(s.slice(end)):html(s)
   return '<div class="bDoc">'+fragment+'</div>'
  }
  if(!asset(v))return '<p>这版没有图片。</p>'
  const [l,t,w,h]=mark.box.map(n=>n*100)
  return '<div class="inspectArea"><div class="inspectFrame">'+(v.sex?'<i style="'+bg(v)+'"></i>':'<img alt="作品" src="'+(v.url||images[v.art])+'">')+(isFirst?'<span class="pinRect current" style="left:'+l+'%;top:'+t+'%;width:'+w+'%;height:'+h+'%"></span>':'')+'</div></div>'
 }
 pop('对照原批注','<p class="modalText">'+html(mark.note)+'</p><div class="bSide">'+[x,y].map((v,i)=>'<section><h3>'+html(v.name)+'</h3>'+preview(v,!i)+'</section>').join('')+'</div>',true)
 $('#inside mark')?.scrollIntoView({block:'center'})
}
function blindResults(root,r,history){
 const sorted=r.cards.slice().sort((a,b)=>b.score-a.score),b=r.cards.find(c=>c.id===r.base)
 const best=sorted.filter(c=>c.score===sorted[0].score),top=best.map(c=>byId(c.id).name).join('、')
 let chosen=sorted.find(c=>c!==b)
 const pending=c=>r.criteria.length-c.checks.filter(Boolean).length
 const first=best.length>1?'并列第一':best[0]===b?'原稿胜出':'改稿胜出'
 root.innerHTML=`<div class="bResult"><div class="row"><div><div class="bStamp">${icon('check')} ${first}</div><h2>${html(top)}</h2><div class="bSub">原稿本轮 ${b.score.toFixed(2)} 分${r.prior==null?'':'，之前的评分为 '+r.prior.toFixed(2)+' 分'}。分差均与本轮原稿比较。</div></div><button class="blue" data-act="report">${icon('save')}导出反馈</button></div><div class="bBoard">${sorted.map(c=>{
 const rank=1+sorted.filter(y=>y.score>c.score).length,x=byId(c.id),id=r.cards.indexOf(c)
 return `<button data-result="${id}" class="bRow" ${b===c?'disabled':''}><b>${pad(rank)}</b><span class="bVersion">${blindLetter(id)}</span><span class="bName">${html(x.name)}<small>${b===c?'原稿':r.criteria.length?'待核对 '+pending(c)+' 项':'改稿'}${c.note?'　·　'+html(c.note):''}</small></span><b>${c.score.toFixed(2)}</b><em class="${c.score>b.score?'plus':c.score<b.score?'minus':''}">${c===b?'基准':blindDelta(c.score,b.score)}</em></button>`
 }).join('')}</div></div><div id="bCompare"></div>`
 function compare(){
  const x=byId(b.id),y=byId(chosen.id)
  all('[data-result]').forEach(el=>el.setAttribute('aria-pressed',String(chosen===r.cards[+el.dataset.result])))
  $('#bCompare').innerHTML=`<div class="bSide">${[x,y].map((v,i)=>'<section><h3>'+(i?'改稿':'原稿')+' · '+html(v.name.replace(/^(改稿|原稿)\s*·\s*/,''))+'</h3><div class="bContent">'+blindMedia(v,r.focus)+'</div></section>').join('')}</div>
  ${r.criteria.length?'<div class="bCheck"><h3>这版解决了原来的问题吗？</h3>'+r.criteria.map((q,j)=>`<div class="bQuestion"><div><b>${html(q.label)}</b>${q.mark?'<button class="link" data-inspect="'+j+'">'+(q.mark.type==='quote'?'查看原句':'查看原框选')+' ›</button>':''}</div><div class="inline">${Object.entries(blindStates).map(([v,name])=>'<button data-fixed="'+v+'" data-check="'+j+'" aria-pressed="'+(chosen.checks[j]===v)+'">'+name+'</button>').join('')}</div></div>`).join('')+'</div>':''}`
  all('.bSide section').forEach((el,i)=>docPreview(el,i?y:x))
  all('[data-inspect]').forEach(el=>el.onclick=()=>inspectBlindMark(r.criteria[+el.dataset.inspect].mark,x,y))
  all('[data-fixed]').forEach(el=>el.onclick=()=>{
   const j=+el.dataset.check,v=el.dataset.fixed
   chosen.checks[j]=chosen.checks[j]===v?'':v
   all('[data-check="'+j+'"]').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.fixed===chosen.checks[j])))
   const info=$('[data-result="'+r.cards.indexOf(chosen)+'"] small')
   info.textContent='待核对 '+pending(chosen)+' 项'+(chosen.note?'　·　'+chosen.note:'')
   invalidate(cat);store()
  })
 }
 all('[data-result]').forEach(el=>el.onclick=()=>{chosen=r.cards[+el.dataset.result];compare()})
 compare()
}
function renderBlind(){
 const root=$('#blind'),members=list()
 if(members.length<2){root.innerHTML='<div class="blank"><h2>先准备一份原稿和一份改稿</h2><button data-act="load">导入作品</button></div>';return}
 let history=[]
 const saved=Array.isArray(blindDB[cat])?blindDB[cat]:[]
 const missing=saved.filter(r=>!hasBlindMedia(r,members))
 try{
  history=saved.filter(r=>hasBlindMedia(r,members)).map(r=>blindRound(r,members,true))
  if(!history.length&&payload.blind?.[cat]&&blindView==null)history.push(makeBlind(payload.blind[cat]))
 }catch(e){
  root.innerHTML='<div class="blank"><h2>无法还原这轮盲测</h2><p>'+html(e.message)+'</p><button data-act="load">补齐原文件</button></div>';return
 }
 blindDB[cat]=[...missing,...history]
 const last=history.at(-1)
 if(last&&!last.revealed)return blindJudge(root,last)
 const index=blindView??(history.length-1)
 root.innerHTML=history.length?`<div class="bHistory"><select id="bRound" aria-label="盲测轮次">${history.map((r,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>第 '+(i+1)+' 轮 · '+html(byId(r.base).name)+'</option>').join('')}<option value="-1" ${index===-1?'selected':''}>新建盲测</option></select><button id="bAgain">再开一轮</button></div><div id="bPanel"></div>`:'<div id="bPanel"></div>'
 if(history.length){
  $('#bRound').onchange=e=>{blindView=+e.target.value;show()}
  $('#bAgain').onclick=()=>{blindView=-1;show()};$('#bAgain').hidden=index===-1
 }
 if(missing.length)root.insertAdjacentHTML('afterbegin','<p class="bSub">另有 '+missing.length+' 轮缺少原文件，补齐作品后可查看和导出。</p>')
 if(index<0)return blindLobby($('#bPanel'),history)
 blindResults($('#bPanel'),history[index],history)
}
