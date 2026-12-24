const assert=require('node:assert/strict'),fs=require('node:fs')
const cards=require('../src/consensus.json')
const financialData=require('../src/financials.json')
const symbols=require('../src/stocks.json').flat().map(r=>r[0])
const tape=require('../src/market.json')
const source=fs.readFileSync('src/atlas.js','utf8').split('function spark')[1].split('function tile')[0].replace('(values,id)','function spark(values,id)')+'\n'+fs.readFileSync('src/finance.js','utf8').split('const fund=')[0]
const S={sym:'NVDA'},cache={}
const panel={innerHTML:'',querySelector:()=>null}
const program=source.slice(0,source.indexOf(' const target=panel.querySelector'))+' return panel.innerHTML\n}'
const api=new Function('consensusMap','financialData','S','read','$','ico','color','pct',program+';return {showFinance,sections,fin,project,company,periods,movePct,published,hasCard}')(
 cards,financialData,S,(key,fallback)=>cache[key]??fallback,()=>panel,k=>k,v=>v>0?'positive':'negative',v=>v.toFixed(2)+'%')
const {fin,sections,project,company,periods,showFinance,movePct,published,hasCard}=api
assert.equal(Object.keys(financialData).length,100)
assert.equal(Object.keys(sections).length,8)
let rendered=0
const lines=['Ticker,Annual periods,Quarterly periods,Last year end,Last quarter end,EPS observations,Dividend observations,Cap observations,Business years,Geography years,Archived estimate or guidance,Estimize directory listing,Daily bars,Last close,Indexed headlines,Newest headline UTC,News checked UTC,Wall St EPS verified 2026-12-24,Wall St revenue verified 2026-12-24,Lician next EPS available,Lician check date,Results checked,Forecast source,Forecast period,Source URL']
for(const sym of symbols){
 S.sym=sym
 const ticker=(sym==='GOOG'?'GOOGL':sym).toLowerCase()
 const fallback=!hasCard(sym)||sym==='CCEP'
 const forecasts='https://stockanalysis.com/stocks/'+ticker+'/forecast/'
 const d=company()
 assert.ok(d.y.length+d.q.length>0,sym)
 const both=[...d.q,...d.y]
 assert.ok(both.some(r=>Number.isFinite(r.e)),sym)
 for(const r of both){
  assert.ok(Number.isFinite(r.r)&&r.r>0,sym)
  assert.ok(!r.calc?.includes('e'))
 }
 for(const [period,split] of [...(d.revenue||[]),...(d.segment||[])]){
  const total=d.y.find(r=>r.end===period).r
  assert.ok(Math.abs(1-split.reduce((n,r)=>n+r[1],0)/total)<=.012)
 }
 for(const freq of ['y','q']){
  if(!d[freq].length)continue
  fin.freq=freq
  for(const tab of Object.keys(sections)){
   fin.tab=tab
   fin.scenario=false
   const html=showFinance()
   assert.ok(html.includes('data-id="'+tab+'" aria-pressed="true"'),sym)
   fin.style='trend'
   const trend=showFinance()
   assert.doesNotMatch(trend,/NaN|undefined|Infinity/)
   if(html.includes('plotspace'))assert.ok(trend.includes('class="trace '))
   fin.style='bars'
   assert.doesNotMatch(html,/NaN|undefined|Infinity|\[object Object\]/)
   if(tab==='estimates'){
    assert.equal(html.includes('widgets/embed/consensus/'),hasCard(sym))
    assert.equal(html.includes('lician.com/embed/earnings/'),cards[sym==='GOOG'?'GOOGL':sym].status==='consensus')
    assert.ok(html.includes('finance.yahoo.com/quote/'))
    assert.ok(html.includes(forecasts))
    if(hasCard(sym))assert.ok(html.includes('/consensus/'+(sym==='GOOG'?'googl':sym.toLowerCase())+'?theme=dark'))
   }
   rendered++
  }
  fin.tab='estimates';fin.scenario=true;fin.rev=12;fin.eps=-15
  const model=project(periods())
  assert.equal(model.filter(x=>x.future).length,3)
  assert.ok(model.filter(x=>x.future).every(v=>v.e===undefined&&v.r===undefined))
  assert.doesNotMatch(showFinance(),/NaN|undefined|Infinity/)
 }
 lines.push([sym,d.y.length,d.q.length,d.y.at(-1)?.end,d.q.at(-1)?.end,both.filter(r=>r.e!=null).length,both.filter(r=>r.p!=null||r.v!=null).length,d.cap?.length||0,d.segment?.length||0,d.revenue?.length||0,published[sym]?'yes':'no',hasCard(sym)?'yes':'no',tape.prices[sym].length,tape.date,tape.news[sym].length,tape.news[sym][0]?.[5]||tape.news[sym][0]?.[0]||'',tape.newsChecked,hasCard(sym)&&sym!=='CCEP'?'yes':'no',hasCard(sym)?'yes':'no',cards[sym==='GOOG'?'GOOGL':sym].status==='consensus'?'yes':'no',cards[sym==='GOOG'?'GOOGL':sym].checked,d.checked,fallback?'Stock Analysis':'Estimize',fallback?'Annual':'Next report',fallback?forecasts:'https://www.estimize.com/widgets/embed/consensus/'+ticker].join(','))
}
assert.equal(new Set(symbols.filter(hasCard).map(x=>x==='GOOG'?'GOOGL':x)).size,94)
// Keep historical fixtures stable as new quarters roll into the live dataset.
S.sym='TSLA';fin.freq='q';fin.scenario=false
const fixture=end=>project([{end,e:.22,r:14e9}])
assert.equal(fixture('2026-09-30').at(-2).eEst,.23)

assert.equal(movePct(1,0),null)
assert.equal(movePct(-8,-10),20)
S.sym='NVDA'
assert.equal(fixture('2026-10-31').at(-1).rEst,130e9)
cache['forecast.NVDA.q']={'2027-01':[3,128]}
assert.equal(fixture('2026-10-31').at(-1).rEst,128e9)
assert.equal(fixture('2026-10-31').at(-1).eEst,3)
S.sym='AMZN'
assert.equal(fixture('2026-09-30').at(-1).rEst,243.5e9)
S.sym='AAPL'
assert.ok(company().q.at(-1).end>='2026-09-26')
fin.freq='y';fin.scenario=true
assert.ok(Math.abs(project(periods()).at(-3).rEst/periods().at(-1).r-1.12)<1e-8)
console.log({tickers:symbols.length,rendered,sections:Object.keys(sections).length,estimates:Object.keys(published).length})
fs.writeFileSync('coverage.csv',lines.join('\n')+'\n')
