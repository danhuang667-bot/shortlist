'use strict'
const assert = require('node:assert/strict')
const test = require('node:test')
const path = require('node:path')
const fs = require('node:fs')
const vm = require('node:vm')
const {webcrypto} = require('node:crypto')
const {build} = require('../shortlist/scripts/build.cjs')
const root = path.join(__dirname,'..')
const read = name => fs.readFileSync(path.join(root,'shortlist','assets',name),'utf8')
const desk = JSON.parse(fs.readFileSync(path.join(root,'examples','copy.json'),'utf8'))
function helpers(){
 const context = vm.createContext({ crypto:webcrypto, items:desk.items, safeMarks:x=>x, document:{addEventListener(){}} })
 vm.runInContext(read('blind.js')+'\n'+read('arena.js'), context)
 return context
}
test('blind order is a permutation and does not mutate the source',()=>{
 const h=helpers(), ids=desk.items.map(x=>x.id)
 for(let i=0;i<30;i++){
  const order=h.shuffled(ids)
  assert.deepEqual([...order].sort(),[...ids].sort())
  assert.equal(ids[0],desk.blind.A.base)
 }
})
test('zero is a real rating, ties survive and gains use the new baseline',()=>{
 const h=helpers()
 const round={base:'A01',prior:10,criteria:[],revealed:true,cards:desk.items.map(({id},i)=>({id,score:[70,82.5,82.5,0][i]}))}
 h.blindDB={A:[round]}
 const out=h.blindExport().A[0]
 assert.deepEqual(Array.from(out.cards,c=>c.delta),[0,12.5,12.5,-70])
 assert.deepEqual(Array.from(out.cards,c=>c.rank),[3,1,1,4])
 round.cards[3].score=null
 assert.throws(()=>h.blindExport())
 round.revealed=false
 assert.equal(h.blindExport().A,undefined)
})
test('invalid imports fail and arena history can be replayed',()=>{
 const h=helpers(), ids=desk.items.map(x=>x.id)
 assert.throws(()=>h.blindRound({base:ids[0],criteria:[],revealed:true,cards:[{id:ids[0],score:1},{id:ids[0],score:2}]},desk.items))
 const first=h.replay(ids,[]).pair
 const s=h.replay(ids,[{a:first[0],b:first[1],prefer:'='}])
 assert.deepEqual(Array.from(s.rows[0]),ids.slice(0,2))
})
test('the standalone file embeds literal text safely and all scripts parse',()=>{
 const html=build({...desk,project:'</script><unexpected>'})
 assert.ok(!html.includes('</script><unexpected>'))
 assert.equal((html.match(/<script/g)||[]).length,2)
 new vm.Script(html.match(/<script>([\s\S]+)<\/script>/)[1])
 assert.throws(()=>build({...desk,items:[desk.items[0],desk.items[0]]}))
})
