const fs=require('fs'),assert=require('node:assert/strict')
const page=fs.readFileSync('index.html','utf8')
const script=page.split('<script>')[1].split('</script>')[0]
new Function(script)
const original=script.slice(script.indexOf('const data='),script.indexOf("$$('[data-icon]"))+script.slice(script.indexOf('const groups='),script.indexOf('let lastAnnounce'))
const routing=script.slice(script.indexOf('const route='),script.indexOf('function syncRoute('))
const comp=script.slice(script.indexOf('function seriesFor'),script.indexOf('function renderTape'))
const f=new Function('document','localStorage',original+routing+comp+';return {shares,groups,index,S,breadth,groupSets,updateRank,route,art,logos,tape,seriesFor,measure,spans}')
const {shares,index,S,breadth,groupSets,updateRank,route,art,logos,tape,seriesFor,measure,spans}=f({documentElement:{},querySelector:()=>null},{getItem:()=>null})
assert.equal(index.size,101)
assert.equal(new Set(shares.map(s=>s.sym==='GOOGL'?'GOOG':s.sym)).size,100)
assert.doesNotMatch(page,/SEC EDGAR|replay|data-do="sample"|external-embedding|id="scrub"/i)
assert.equal(updateRank().length,101)
assert.equal(breadth.reduce((s,n)=>s+n,0),101)
const pairs=new Set()
S.view='studio'
let bars=0,news=0
for(const [ticker,r] of index){
 S.sym=ticker;S.peer=null
 assert.equal(route(),'#'+ticker)
 assert.equal(r.bars.at(-1)[0],tape.date)
 if(tape.news[ticker].length)news++
 for(const story of tape.news[ticker]){
  const url=new URL(story[3])
  assert.equal(url.protocol,'https:')
  assert.ok(!url.username&&!url.password&&url.hostname.includes('.'))
  assert.ok(story[1]&&story[2]&&Number.isFinite(Date.parse(story[0])))
  if(story[5])assert.ok(story[5].startsWith(story[0])&&Number.isFinite(Date.parse(story[5])))
 }
 for(const [i,[day,o,h,l,c,v]] of r.bars.entries()){
  assert.ok(!i||r.bars[i-1][0]<day)
  assert.ok(l>0&&l<=Math.min(o,c)&&Math.max(o,c)<=h&&v>0)
  bars++
 }
 for(const peer of index.keys()){
  if(ticker===peer)continue
  S.peer=peer
  assert.equal(route(),'#'+ticker+'/'+peer)
  const aligned=seriesFor(ticker,peer,63)
  assert.ok(aligned.length>=2&&aligned.every(([a,b])=>a[0]===b[0]))
  pairs.add(route())
 }
}
assert.equal(pairs.size,10100)
S.view='atlas'
for(const span of Object.keys(spans)){
 measure(span)
 for(const [i,rs] of groupSets.entries()){
  S.group=i
  const leaders=updateRank().slice(0,3).map(r=>r.sym)
  assert.deepEqual(rs.slice(0,3).map(r=>r.sym),leaders)
  for(const r of rs){
   const start=r.bars.find(b=>b[0]===tape.sessions.at(-spans[span]-1))
   if(start)assert.ok(Math.abs((r.close/start[4]-1)*100-r.move)<.005001)
   else assert.equal(r.move,null)
  }
 }
}
for(const [,icon] of page.matchAll(/(?:data-icon="|ico\(')([A-Z][A-Za-z0-9]+)/g))assert.ok(art[icon],icon)
console.log({securities:index.size,bars,news,pairs:pairs.size,companyMarks:Object.keys(logos).length,groups:groupSets.map(r=>r.length),size:page.length})
