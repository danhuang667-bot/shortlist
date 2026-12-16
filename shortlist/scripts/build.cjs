'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const readAsset=name=>fs.readFileSync(path.join(__dirname,'..','assets',name),'utf8')
const digest=b=>crypto.createHash('sha256').update(b).digest('hex')
const types={jpg:'jpeg',jpeg:'jpeg',webp:'webp',png:'png',gif:'gif',avif:'avif',bmp:'bmp'}
const inline=/^data:image\/(?:jpeg|png|webp|gif|avif|bmp);base64,[a-z0-9+/]+=*$/i
function local(file){
 const ext=path.extname(file).slice(1).toLowerCase()
 if(!Object.hasOwn(types,ext)&&!['md','markdown','txt','htm','html'].includes(ext))throw Error('不支持此文件格式 '+file)
 if(fs.statSync(file).size>40*1024*1024)throw Error('单个文件上限为 40 MiB '+file)
 const bytes=fs.readFileSync(file),id='X'+digest(bytes),name=path.basename(file)
 const common={id,name,set:'X',file:true}
 return types[ext]?{...common,type:'图片',url:'data:image/'+types[ext]+';base64,'+bytes.toString('base64')}:{...common,type:ext.startsWith('ht')?'html':ext==='txt'?'txt':'md',text:bytes.toString('utf8')}
}
function build(input){
 const data={items:[],images:{},groups:{},project:'Shortlist',...input}
 if(!data.revision)data.revision=digest(JSON.stringify(data)).slice(0,22)
 const ids=new Set()
 for(const [key,u] of Object.entries(data.images)){
  if(!/^[\w\u4e00-\u9fff-]{1,80}$/.test(key)||!inline.test(u))throw Error('Invalid embedded image '+key)
 }
 for(const x of data.items){
  if(!/^[a-z0-9_-]{1,100}$/i.test(x.id)||ids.has(x.id)||!x.name)throw Error('候选必须有唯一 ID 和名称 '+x.name)
  ids.add(x.id)
  if(!/^[a-z][a-z0-9_-]{0,48}$/i.test(x.set)||['constructor','prototype','__proto__'].includes(x.set)||x.set!=='X'&&!Object.hasOwn(data.groups,x.set))throw Error('无效组名 '+x.set)
  if(x.url&&!inline.test(x.url)||x.sex&&(!Object.hasOwn(data.images,x.sex)||!Number.isInteger(x.index)||x.index<0||x.index>5)||x.art&&!Object.hasOwn(data.images,x.art))throw Error('图片数据异常 '+x.name)
 }
 const css=['review.css','landscape.css','studio.css','blind.css'].map(readAsset).join('\n')
 const js=['review.js','arena.js','marks.js','blind.js','insights.js'].map(readAsset).join('\n;\n')+'\n;show()\n'
 return readAsset('review.html').replace('/*STYLE*/',()=>css).replace('/*SCRIPT*/',()=>js).replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
}
function run(argv){
 const files=[]
 let out,project,feedback,def={},mode='single'
 for(let i=0;i<argv.length;i++){
  const v=argv[i]
  if(v==='--out')out=argv[++i]
  else if(v==='--title')project=argv[++i]
  else if(v==='--feedback')feedback=JSON.parse(fs.readFileSync(argv[++i],'utf8').replace(/^\uFEFF/,''))
  else if(v==='--duel')mode='duel'
  else if(v==='--blind')mode='blind'
  else if(v==='--manifest'){
   const arg=argv[++i]
   def=JSON.parse(fs.readFileSync(arg,'utf8').replace(/^\uFEFF/,''))
   if(!Array.isArray(def.items))throw Error('清单需要 items 数组')
   def.images={}
   def.items=def.items.map(({id,name,set,kind,effect,example,image,seed},i)=>{
    const x={id:id||'A'+(i+1),name,set:set||'A',kind:kind||'候选',effect:effect||'',example,seed}
    if(image){
     const a=local(path.resolve(path.dirname(arg),image));if(!a.url)throw Error('插图需要图片文件')
     def.images[a.id]=a.url;x.art=a.id
    }else{x.file=true;x.type='txt';x.text=[name,effect,example].filter(Boolean).join('\n\n')}
    return x
   })
   def.groups=def.groups||{A:'候选作品'}
   for(const [key,s] of Object.entries(def.suggestions||{})){
    if(!Array.isArray(s?.ids)||!s.id||typeof s.rule!=='string'||![s.id,...s.ids].every(id=>def.items.some(x=>x.id===id&&x.set===key)))throw Error('偏好依据与分组不匹配 '+key)
   }
  }else if(v.startsWith('--'))throw Error('未知选项 '+v)
  else files.push(v)
 }
 if(!out||!out.toLowerCase().endsWith('.html'))throw Error('请指定 --out 新文件.html')
 const items=[...def.items||[],...new Map(files.map(f=>{const x=local(f);return [x.id,x]})).values()]
 const input={items,project:project||def.project||feedback?.project||'本地作品评审',start:mode}
 for(const key of ['groups','images','tags','suggestions','blind'])if(def[key])input[key]=def[key]
 if(feedback){
  if(!['shortlist-1','shortlist-2'].includes(feedback.format)||!Array.isArray(feedback.items)||!feedback.items.length)throw Error('请选择有效的 Shortlist 反馈')
  const used=new Set()
  for(const r of feedback.items){
   const x=items.find(v=>v.id===r.id)
   if(!x||used.has(r.id)||(x.name!==r.name&&!/^X[a-f0-9]{64}$/.test(r.id))||(x.effect||'')!==(r.effect||'')||(x.example||'')!==(r.example||''))throw Error('原作品与反馈不匹配 '+r.id)
   used.add(r.id)
   const {score,vote,tier,tags,note,marks}=r
   x.seed={score,vote,tier,tags,note,marks}
  }
  input.initialArenas=feedback.arenas||{}
  input.initialBlind=feedback.blind||{}
  if(!input.suggestions)input.initialDrafts=feedback.preferences||{}
 }
 if(mode==='blind'&&items.length){
  if(items.length<2)throw Error('盲测至少需要两份不同的作品')
  if(!input.blind)input.blind=Object.fromEntries([...new Set(items.map(x=>x.set))].flatMap(k=>{
   const group=items.filter(x=>x.set===k)
   return group.length<2?[]:[[k,{base:group[0].id}]]
  }))
 }
 for(const [k,b] of Object.entries(input.blind||{})){
  const group=items.filter(x=>x.set===k).map(x=>x.id)
  const vs=b.variants||group.filter(id=>id!==b.base)
  if(!group.includes(b.base)||!Array.isArray(vs)||!vs.length||!vs.every(id=>group.includes(id))||new Set([b.base,...vs]).size!==vs.length+1||b.checks&&!Array.isArray(b.checks))throw Error('请检查盲测原稿、改稿和核对项 '+k)
 }
 const html=build(input)
 fs.mkdirSync(path.dirname(out),{recursive:true})
 fs.writeFileSync(out,html,{flag:'wx'})
 console.log(path.resolve(out),items.length+' 项')
}
module.exports={build,local}
if(require.main===module)run(process.argv.slice(2))
