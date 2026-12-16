// 用已知顺序定位新选手，允许并列。原始对决逐场保存，可重放和撤销。
function replay(ids,log){
 const rows=ids.length?[[ids[0]]]:[]
 let cursor=1,turn=0
 while(cursor<ids.length){
  const candidate=ids[cursor]
  let lo=0,hi=rows.length,placed=false
  while(lo<hi){
   const mid=Math.floor((lo+hi)/2),pivot=rows[mid][0]
   const pair=turn%2?[candidate,pivot]:[pivot,candidate]
   const choice=log[turn]
   if(!choice)return {rows,cursor,pair,turn}
   if(choice.a!==pair[0]||choice.b!==pair[1]||![...pair,'='].includes(choice.prefer))throw Error('对决顺序与候选不符')
   turn++
   if(choice.prefer==='='){rows[mid].push(candidate);placed=true;break}
   if(choice.prefer===candidate)hi=mid
   else lo=mid+1
  }
  if(!placed)rows.splice(lo,0,[candidate])
  cursor++
 }
 if(turn!==log.length)throw Error('对决记录超出轮次')
 return {rows,cursor,pair:null,turn}
}
function validateArena(value,members){
 if(!value||!Array.isArray(value.ids)||!Array.isArray(value.log))return null
 const ids=value.ids.slice(),valid=new Set(members.map(x=>x.id))
 if(ids.length<2||new Set(ids).size!==ids.length||!ids.every(id=>valid.has(id)))return null
 try{
  const log=value.log.map(o=>({a:o.a,b:o.b,prefer:o.prefer}))
  replay(ids,log);return {ids,log}
 }catch{return null}
}
function shortlistPool(pool){
 const fav=pool.filter(o=>['夯','顶级'].includes(data(o).tier)||data(o).vote==='up')
 return fav.length>=2?fav:pool
}
function arenaState(){
 const ar=validateArena(arenas[cat],list())||{ids:shortlistPool(list()).map(x=>x.id),log:[]}
 arenas[cat]=ar
 return {...replay(ar.ids,ar.log),...ar}
}
function comparisonCard(id,side){
 const x=byId(id),label=side?'B':'A',img=asset(x)
 const preview=x.file&&!x.url?(x.type==='html'?'<iframe sandbox="" title="静态内容"></iframe>':'<div class="readDuel">'+(x.type==='md'?markdown(x.text):html(x.text))+'</div>'):(img?'<div class="arenaArt'+(x.sex?' portrait':x.url?' external':'')+'"><i style="'+bg(x)+'"></i></div>':'')
 return '<section class="contestant"><button class="expandDuel" data-zoom="'+side+'" aria-label="放大 '+label+'">'+icon('zoom')+'</button><span class="letter">'+label+'</span>'+preview+'<div class="arenaText"><h2>'+html(x.name)+'</h2><p>'+html(x.effect)+'</p>'+(x.example?'<small>'+html(x.example)+'</small>':'')+'</div><button class="voteDuel" data-pick="'+side+'"><kbd>'+label+'</kbd>更喜欢'+(side?'右边':'左边')+'</button></section>'
}
function drawPlaces(st){
 let pos=1
 return st.rows.map(row=>{
 const i=pos;pos+=row.length
 return row.map(id=>{const x=byId(id)
 return '<button data-go="'+list().indexOf(x)+'" class="place"><b>'+pad(i)+'</b>'+(asset(x)?'<i style="'+bg(x)+'"></i>':'')+'<span>'+html(x.name)+'</span><small>'+html(row.length>1?'并列':st.pair?'暂定':'第 '+i+' 名')+'</small></button>'
 }).join('')}).join('')
}
function renderArena(){
 const root=$('#duels')
 if(list().length<2){root.innerHTML='<div class="blank"><h2>还差一位对手</h2><p>同组有两项作品，就能开始对比。</p><button data-act="load">导入更多作品</button></div>';return}
 const state=arenaState(),{cursor,ids,log,rows,pair}=state
 const head='<div class="arenaHead row"><div><b>'+(pair?'第 '+(log.length+1)+' 场':'本组已排完')+'</b><small>'+ids.length+' 项参赛　·　'+log.length+' 场已完成</small></div><div class="inline"><button data-ar="roster">'+icon('tiles')+'挑选对手</button><button data-ar="undo" '+(log.length?'':'disabled')+'>'+icon('undo')+'撤回</button></div></div>'
 const line='<div class="compareBar"><i style="width:'+((cursor-1)*100/(ids.length-1))+'%"></i></div>'
 const ranks='<div class="places">'+drawPlaces(state)+'</div>'
 root.innerHTML=head+line+(pair?'<div class="pair">'+pair.map(comparisonCard).join('')+'<em>VS</em></div><div class="arenaFoot"><button data-ar="tie">两边一样喜欢 <kbd>=</kbd></button></div><div class="row statusLine"><small>先排两项，再逐个插入。只比较还没排清的选项。</small><button class="link" data-ar="result">'+cursor+' / '+ids.length+' 已入榜　查看进度 ›</button></div>':'<div class="finalBoard"><h2>擂台排名</h2><p>共比了 '+log.length+' 场。点击作品复查原评分。</p>'+ranks+'<div class="inline"><button data-ar="reset">重新比一轮</button><button class="blue" data-tab="insights">看偏好总结</button></div></div>')
 if(pair)all('.contestant').forEach((el,i)=>docPreview(el,byId(pair[i])))
}
function arenaRoster(){
 const st=arenaState(),members=list()
 pop('挑选参赛项','<div class="row poolTools"><button data-ar="all">全组</button><button data-ar="best">夯、顶级或点赞</button><button data-ar="none">清空选择</button></div><div id="roster">'+members.map((x,i)=>'<label><input type="checkbox" value="'+i+'" '+(st.ids.includes(x.id)?'checked':'')+'>'+(asset(x)?'<i style="'+bg(x)+'"></i>':'')+html(x.name)+'</label>').join('')+'</div><p class="modalText">至少选两项。更换名单会重新开赛，原作品评分保留。</p><button class="blue" data-ar="start">确认名单</button>')
}
function arenaAction(act){
 if(mode!=='duel'||list().length<2)return
 const s=arenaState()
 if(act==='roster')return arenaRoster()
 if(['all','none','best'].includes(act)){
  all('#roster input').forEach(el=>{const z=data(list()[+el.value]);el.checked=act==='all'||act==='best'&&(['夯','顶级'].includes(z.tier)||z.vote==='up')});return
 }
 if(act==='result')return pop('当前顺序','<p class="modalText">还有 '+(s.ids.length-s.cursor)+' 项没有排定。对决不改变原来的打分。</p><div class="places">'+drawPlaces(s)+'</div>')
 if(act==='start'||act==='reset'){
  const ids=act==='start'?all('#roster input:checked').map(el=>list()[+el.value].id):s.ids
  if(ids.length<2){$('#inside .modalText').textContent='请至少选两项再开始。';return}
  if(act==='start'&&ids.join()===s.ids.join()){modal.close();return}
  if(s.log.length&&!confirm('重新开赛会清除本组之前的对决记录。确认继续？'))return
  arenas[cat]={ids,log:[]};modal.close()
 }else if(act==='undo')s.log.pop()
 else if(s.pair&&['0','1','tie'].includes(act)){
  s.log.push({a:s.pair[0],b:s.pair[1],prefer:act==='tie'?'=':s.pair[+act]})
 }else return
 invalidate(cat);store();renderArena()
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el)return
 if(el.dataset.ar||el.dataset.pick!=null)arenaAction(el.dataset.ar||el.dataset.pick)
 if(el.dataset.zoom!=null){
  const x=byId(arenaState().pair[+el.dataset.zoom])
  pop(x.name,media(x,true),true);docPreview($('#inside'),x)
 }
 if(el.dataset.go!=null&&modal.open)modal.close()
})
document.addEventListener('keydown',e=>{
 if(mode!=='duel'||!items.length||e.repeat||modal.open||$('#marks').open||e.target.matches('input,select,textarea')||e.ctrlKey||e.altKey||e.metaKey)return
 const action={a:'0',b:'1','=':'tie',z:'undo'}[e.key.toLowerCase()]
 if(action){e.preventDefault();arenaAction(action)}
})
