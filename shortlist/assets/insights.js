function emptyView(){
 for(const sel of ['.filters','#rank','#duels','#insights','#single','#blind'])$(sel).hidden=true
 all('nav button, [data-act="report"]').forEach(b=>b.disabled=true)
 const empty=$('#empty');empty.hidden=false
 empty.innerHTML=`<div class="blank"><span>${icon('tiles')}</span><h1>这次想挑哪一版？</h1><p>拖进一组图片或文稿，逐项打分，或直接两两对比。</p><button class="blue" data-act="files">${icon('load')}选择本地作品</button><p><small>图片 · 三视图 · Markdown · TXT · 静态 HTML</small></p><small>续评时同时选中原文件和反馈 JSON。内容只留在本机。</small></div>`
}
function invalidate(group){
 const d=drafts[group]
 if(d){d.confirmed=false;d.stale=true}
}
function tally(pool){
 const sorted=pool.filter(x=>data(x).score!=null).sort((x,y)=>data(y).score-data(x).score)
 const liked=pool.filter(x=>data(x).vote==='up'),bad=pool.filter(x=>data(x).vote==='down')
 const high=pool.filter(x=>['夯','顶级'].includes(data(x).tier)),low=pool.filter(x=>data(x).tier==='拉完了')
 const annotated=pool.filter(x=>{const a=data(x);return a.tags.length||a.note||a.marks.length})
 const mean=sorted.length?(sorted.reduce((n,x)=>n+data(x).score,0)/sorted.length).toFixed(2):'—'
 return {sorted,liked,bad,high,low,annotated,mean}
}
function brief(x){
 const a=data(x);return [a.score==null?'':a.score.toFixed(2),votes[a.vote],a.tier,...a.tags].filter(Boolean).join(' · ')||(done(x)?'已留意见':'未评')
}
function rankState(k){
 const ar=validateArena(arenas[k],items.filter(x=>x.set===k))
 if(!ar)return null
 const st=replay(ar.ids,ar.log)
 return {...ar,ranking:st.rows,complete:!st.pair}
}
function sampleFor(k){
 const v=payload.suggestions?.[k]
 return v&&items.filter(x=>x.set===k).every(x=>original[x.id]===JSON.stringify(data(x)))?v:null
}
function makeDraft(pool,st){
 const {sorted,high,liked,low,bad,annotated}=tally(pool)
 const names=arr=>arr.slice(0,3).map(x=>'「'+x.name+'」').join('、')
 const parts=[]
 if(st?.complete)parts.push('下一轮优先拿擂台第一的 '+names(st.ranking[0].map(byId))+' 做对照。')
 if(liked.length)parts.push('保留我点赞的 '+names(liked)+' 作为参考。')
 if(high.length)parts.push('以 '+names(high)+' 的完成度为目标。')
 if(!liked.length&&!high.length&&sorted.length>1&&data(sorted[0]).score>data(sorted.at(-1)).score)parts.push('对照 '+names([sorted[0]])+' 复核 '+names([sorted.at(-1)])+'。')
 if(bad.length||low.length)parts.push('优先重看 '+names([...new Set([...bad,...low])])+'。')
 const a=annotated.find(x=>data(x).marks.length)||annotated[0]
 if(a){const r=data(a);parts.push('「'+a.name+'」'+(r.marks[0]?markCaption(r.marks[0])+' '+r.marks[0].note:r.note||r.tags.join('、')))}
 return parts.join('\n').slice(0,1600)
}
function renderInsights(){
 const pool=list(),{sorted,high,liked,low,bad,annotated,mean}=tally(pool),st=rankState(cat),s=sampleFor(cat),d=drafts[cat]
 const evidence=x=>`<button class="proof" data-go="${pool.indexOf(x)}">${asset(x)?'<i style="'+bg(x)+'"></i>':''}<span>${html(x.name)}<small>${html(brief(x))}</small></span></button>`
 const block=(title,arr)=>!arr.length?'':`<div class="evidence"><h3>${title}</h3><div class="inline">${arr.map(evidence).join('')}</div></div>`
 const totalMarks=pool.reduce((n,x)=>n+data(x).marks.length,0)
 const stats=[['已评',count()+' / '+pool.length],['平均分',mean],['有数字分',sorted.length],['局部批注',totalMarks],['已对决',st?.log.length||0]]
 const pinGroup=annotated.map(x=>{const a=data(x);return `<div class="pinSummary">${evidence(x)}<div>${a.note?'<p>'+html(a.note)+'</p>':''}${a.marks.map((m,i)=>'<button data-revisit="'+pool.indexOf(x)+'" data-which="'+i+'"><small>'+html(markCaption(m))+'</small>'+html(m.note)+'</button>').join('')}</div></div>`}).join('')
 const reference=st?.log.length?block(st.complete?'擂台第一':'擂台暂列第一',st.ranking[0].map(byId)):''
 const top=sorted.slice(0,3),last=sorted.filter(x=>!top.includes(x)).slice(-3).reverse()
 const proof=reference+block('高分作品',top)+block('得分靠后',last)+block('很不错',liked)+block('不太行',bad)+block('夯 / 顶级',high)+block('拉完了',low)
 const quote=annotated.find(x=>data(x).marks.some(m=>m.type==='quote'))
 const alternative=quote?data(quote).marks.find(m=>m.type==='quote'):null
 const draft=d?.text??s?.rule??makeDraft(pool,st)
 const blindCount=blindDB[cat]?.filter?.(v=>v.revealed)?.length||0
 const blindLink=blindCount?'<section class="memo"><div class="row"><h2>盲测已揭晓 '+blindCount+' 轮</h2><button data-tab="blind">查看改稿分差</button></div></section>':''
 const sample=s?`<section class="memo"><div class="row"><h2>我读到的偏好</h2><small>首轮反馈 · 待核对</small></div><p>${html(s.why)}</p><div class="inline">${s.ids.map(byId).filter(Boolean).map(evidence).join('')}</div><p class="caveat">${html(s.limit)}</p><h3>改一版试试 · ${html(byId(s.id)?.name)}</h3><div class="beforeAfter"><div><small>原稿</small>${html(byId(s.id)?.effect)}</div><div><small>修改建议</small>${html(s.after)}</div></div></section>`:`<section class="memo"><h2>下一轮怎么改</h2><p>${html(makeDraft(pool,st)||'还没有足够的差异。挑两个候选打一场，或给想改的细节加一条批注。')}</p>${alternative?'<div class="beforeAfter"><div><small>原文</small>'+html(alternative.quote)+'</div><div><small>你的修改要求</small>'+html(alternative.note)+'</div></div>':''}<small>将反馈交给 Codex，可进一步分析原因并给出具体改稿。</small></section>`
 $('#insights').innerHTML=`<div class="stats">${stats.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')}</div><div class="insightCols">
 <div>${blindLink}${sample}<section class="memo"><div class="row"><h2>下一轮偏好</h2><span id="draftStatus"></span></div><textarea id="draftText" maxlength="1600" rows="4" placeholder="写一条能直接用来改稿的要求" aria-label="偏好草稿">${html(draft)}</textarea><p class="caveat">确认状态只随反馈导出。实际写入项目前，Codex 会向你核对修改样例。</p><div class="inline"><button id="approve" class="blue"></button><button data-act="report">${icon('save')}导出反馈</button></div></section></div>
 <div><section class="memo"><div class="row"><h2>回看依据</h2><small>点击作品重新评审</small></div>${proof||'<p class="caveat">本组还没有分数、赞踩、高低档或对决结果。</p>'}${pool.some(x=>done(x)&&data(x).score==null)?block('评过，未打数字分',pool.filter(x=>done(x)&&data(x).score==null)):''}</section>
 ${pinGroup?'<section class="memo"><h2>标签与批注</h2>'+pinGroup+'</section>':''}</div></div>`
 const field=$('#draftText'),btn=$('#approve')
 function state(){
  const d=drafts[cat],yes=!!d?.confirmed
  $('#draftStatus').textContent=yes?'已确认 · 待导出':d?.stale?'反馈有变 · 请复核':'草稿'
  btn.disabled=!field.value.trim()
  btn.textContent=yes?'撤销确认':'确认这条偏好'
 }
 state()
 field.oninput=()=>{drafts[cat]={text:field.value,confirmed:false};state();store()}
 btn.onclick=()=>{drafts[cat]={text:field.value,confirmed:!drafts[cat]?.confirmed};state();store()}
 all('[data-revisit]').forEach(b=>b.onclick=()=>{go(+b.dataset.revisit);editMarks(pick());$('#pins [data-pin="'+b.dataset.which+'"]').click()})
}
function pack(){
 const groups=[...new Set(items.map(x=>x.set))]
 const results={},preferences={}
 for(const k of groups){
  const ar=rankState(k);if(ar)results[k]=ar
  const d=drafts[k]
  if(d)preferences[k]={text:d.text,confirmed:!!d.confirmed,stale:!!d.stale}
  else if(sampleFor(k))preferences[k]={text:sampleFor(k).rule,confirmed:false}
  else {const text=makeDraft(items.filter(z=>z.set===k),ar);if(text)preferences[k]={text,confirmed:false}}
 }
 return {format:'shortlist-2',project,revision,date:new Date().toISOString(),items:items.map(x=>({id:x.id,name:x.name,set:x.set,group:sets[x.set],kind:x.kind||x.type,effect:x.effect,example:x.example,reviewed:done(x),...data(x)})),arenas:results,preferences,blind:blindExport()}
}
function summary(){
 const p=pack(),lines=['# '+project,'']
 for(const k of new Set(items.map(x=>x.set))){
  lines.push('## '+sets[k])
  for(const x of items.filter(y=>y.set===k&&done(y))){
   const a=data(x);lines.push('- '+x.id+' '+x.name+'　'+brief(x)+(a.note?'　'+a.note:''))
   for(const m of a.marks)lines.push('  - '+markCaption(m)+'　'+m.note)
  }
  const ar=p.arenas[k],d=p.preferences[k]
  lines.push(...blindSummary(p.blind[k]))
  if(ar)lines.push('','擂台'+(ar.complete?'终榜':'暂列')+'　'+ar.ranking.map(r=>r.map(id=>byId(id).name).join(' = ')).join(' ＞ ')+'（'+ar.log.length+' 场）')
  if(d?.text)lines.push('','偏好'+(d.confirmed?'（已确认，待核对写入）':'（待核对）'),'','> '+d.text.replaceAll('\n','\n> '))
  lines.push('')
 }
 return lines.join('\n')
}
function feedbackMenu(){
 pop('导出反馈',`<p class="modalText">全部分组 · 已评 ${items.filter(done).length} / ${items.length} 项 · ${items.reduce((n,x)=>n+data(x).marks.length,0)} 条批注。JSON 可带回原作品继续评审。</p><div class="choices"><button class="blue" data-act="json">${icon('save')}下载完整反馈 JSON</button><button data-act="md">下载可读版 Markdown</button><button data-act="clip">复制已评意见</button></div><p class="modalText">包含评分、对决、偏好和已揭晓的盲测。进行中的盲测仅保留在当前浏览器。导入文件只保留名称、内容指纹与选中的片段，原始素材请自行留存。</p>`)
}
function readReport(r){
 if(!['shortlist-1','shortlist-2'].includes(r?.format)||!Array.isArray(r.items))throw Error('请选择 Shortlist 导出的反馈 JSON')
 const entries=r.items.filter(v=>{const x=byId(v?.id);return x&&(x.name===v.name||/^X[a-f0-9]{64}$/.test(x.id))&&(!x.effect||x.effect===v.effect)&&(!x.example||x.example===v.example)})
 if(!entries.length||entries.length!==r.items.length||new Set(entries.map(x=>x.id)).size!==entries.length)throw Error('候选不匹配。请先打开对应评审台或导入同一批原文件。')
 const keys=[...new Set(entries.map(v=>byId(v.id).set))]
 const valid={}
 for(const k of keys)if(r.arenas?.[k]){
  const ar=validateArena(r.arenas[k],entries.filter(v=>byId(v.id).set===k))
  if(!ar)throw Error('对决记录与原作品不符，未载入')
  valid[k]=ar
 }
 const recovered=Object.create(null)
 for(const k of keys)if(r.blind?.[k]){
  if(!Array.isArray(r.blind[k]))throw Error('盲测数据格式不正确')
  recovered[k]=r.blind[k].map(round=>blindRound(round,entries.filter(v=>byId(v.id).set===k)))
 }
 pending={entries,keys,valid,prefs:r.preferences,recovered}
 pop('恢复这份反馈？',`<p class="modalText">${html(r.project)} · ${entries.length} 项</p><p class="modalText">将替换对应作品的评分和批注，并覆盖相应分组的擂台、盲测历史（含未完成轮次）与草稿。导入的偏好需要重新确认。</p><div class="inline"><button data-act="close">取消</button><button class="blue" data-act="merge">恢复反馈</button></div>`)
}
function restoreReport(){
 if(!pending)return
 const {entries,keys,valid,prefs,recovered}=pending
 for(const v of entries)db[v.id]=normalize(v)
 for(const k of keys){
  if(valid[k])arenas[k]=valid[k];else delete arenas[k]
  blindDB[k]=recovered[k]||[]
  const d=prefs?.[k]
  if(typeof d?.text==='string')drafts[k]={text:d.text.slice(0,1600),confirmed:false};else delete drafts[k]
 }
 pending=null;modal.close();cat=keys[0];pos=0;mode='insights';show();toast('已恢复 '+entries.length+' 项反馈')
}
