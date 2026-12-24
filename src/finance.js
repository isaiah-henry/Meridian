const sections={
 overview:['Overview','overview'],cap:['Market cap','market-cap'],statements:['Statements','income-statement'],statistics:['Statistics','statistics-and-ratios'],estimates:['Estimates','estimates'],dividends:['Dividends','dividends'],earnings:['Earnings','earnings'],segments:['Segments','segments']
}
const labels={r:'Revenue',n:'Net income',o:'Operating income',d:'Research and development',g:'Gross profit',e:'Diluted EPS',a:'Total assets',l:'Total liabilities',b:'Equity',c:'Cash and equivalents',s:'Shares outstanding',p:'Cash dividends paid',v:'Declared per share',f:'Operating cash flow',i:'Investing cash flow',j:'Financing cash flow',x:'Capital expenditure',free:'Free cash flow',gross:'Gross margin',net:'Net margin',op:'Operating margin',lev:'Liabilities / assets',rd:'R&D / revenue',cash:'Cash / assets',growth:'Revenue growth · YoY',cap:'Market capitalisation',po:'Cash dividends / net income'}
const groupsFin={Income:['r','g','o','n','e','d'],'Balance sheet':['a','l','b','c','s'],'Cash flow':['f','i','j','x','free']}
const percentages=['gross','net','op','lev','rd','cash','growth','po']
const fin={style:'bars',tab:'overview',freq:'y',statement:'Income',metric:'r',stat:'net',side:'segment',edit:false,scenario:false,eps:0,rev:0}
const money=Number.isFinite
const fmt=(n,k='')=>{
 if(!money(n))return '—'
 const size=Math.abs(n)
 const digits=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
 if(percentages.includes(k))return digits(n)+'%'
 if(k==='v'||k==='e')return size>0&&size<.1&&Math.round(n*100)/100!==n?String(+n.toFixed(4)):digits(n)
 for(const [m,u] of [[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']])if(size>=m)return digits(n/m)+u
 return digits(n)
}
function esc(x){return String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
const company=()=>financialData[S.sym==='GOOG'?'GOOGL':S.sym]
const month=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'2-digit',timeZone:'UTC'})
const movePct=(v,u)=>money(v)&&money(u)&&u!==0?(v-u)/Math.abs(u)*100:null
const finChange=x=>money(x)?'<span class="'+color(x)+'">'+pct(x)+'</span>':'—'
const outLink=(url,txt)=>'<a class="f-link" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(txt)+ico('ArrowUpRight')+'</a>'

const displayPeriod=(end,freq)=>freq==='y'?end.slice(0,4):month(end)
function getRows(data,freq){
 return data[freq].map((row,i,all)=>{
  const old=all.find(y=>Math.abs((Date.parse(row.end)-Date.parse(y.end))/86400000-365)<17)
  const ratio=(a,b)=>money(a)&&money(b)&&b>0?100*a/b:null
  return {...row,label:displayPeriod(row.end,freq),growth:movePct(row.r,old?.r),prev:old,net:ratio(row.n,row.r),gross:ratio(row.g,row.r),op:ratio(row.o,row.r),lev:ratio(row.l,row.a),cash:ratio(row.c,row.a),po:ratio(row.p,row.n),rd:ratio(row.d,row.r),free:money(row.f)&&money(row.x)?row.f-row.x:null}
 })
}
function periods(){
 const d=company()
 if(!d[fin.freq].length)fin.freq=fin.freq==='q'?'y':'q'
 return getRows(d,fin.freq)
}
function chips(key,options,current,disabled=[]){
 return '<div class="f-switch">'+Object.entries(options).map(([id,text])=>'<button data-fin="'+key+'" data-id="'+id+'" aria-pressed="'+(current===id)+'" '+(disabled.includes(id)?'disabled':'')+'>'+esc(text)+'</button>').join('')+'</div>'
}
function empty(text){return '<div class="f-empty">'+esc(text)+'</div>'}
function stats(rows,keys){
 const last=rows.at(-1)
 return '<div class="figures">'+keys.map(k=>{
  const change=movePct(last[k],last.prev?.[k])
  const vals=rows.map(r=>r[k])
  return '<div>'+(vals.length>1&&vals.every(money)?spark(vals,'metric'+k):'')+'<small>'+labels[k]+'</small><strong>'+fmt(last[k],k)+'</strong>'+(money(change)&&!percentages.includes(k)?'<small>'+finChange(change)+' YoY</small>':'')+'</div>'
 }).join('')+'</div>'
}
function table(rows,lines,extra=''){
 return '<div class="tablewrap" tabindex="0"><table><thead><tr><th>'+esc(extra||company().unit)+'</th>'+rows.map(r=>'<th title="'+esc(r.end)+'">'+esc(r.label)+'</th>').join('')+'</tr></thead><tbody>'+lines.map(([txt,value,cls])=>'<tr class="'+(cls||'')+'"><th>'+txt+'</th>'+rows.map((r,i)=>'<td>'+value(r,i)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
const fieldLines=keys=>keys.map(k=>[labels[k],r=>fmt(r[k],k)+(money(r[k])&&r.calc?.includes(k)?'<sup title="Derived from cumulative totals">*</sup>':''),k===fin.metric&&fin.tab==='statements'?'emph':''])
function barChart(rows,k,{peer=null,peerName='',title=labels[k],unit=company().unit,legend='Reported',hue='',extra='',noTable=false}={}){
 const vals=rows.flatMap(r=>[r[k],peer?r[peer]:null]).filter(money)
 if(!vals.length)return empty(title+' is unavailable for these periods')
 const hi=Math.max(...vals,0),lo=Math.min(...vals,0)
 const step=(hi-lo||1)/4
 const pow=10**Math.floor(Math.log10(step)),gap=([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(x=>x*pow>=step)||10)*pow
 let max=Math.ceil(hi/gap)*gap,min=Math.floor(lo/gap)*gap
 if(max===min)max+=gap
 const y=v=>100*(max-v)/(max-min)
 let grid=''
 for(let i=0;i<=Math.round((max-min)/gap);i++){
  let v=max-gap*i
  if(Math.abs(v)<gap*.001)v=0
  grid+='<div class="guideline '+(v===0?'zero':'')+'" style="top:'+y(v)+'%"><span>'+fmt(v,k)+'</span></div>'
 }
 function bar(v,secondary){
  if(!money(v))return '<i class="missing"></i>'
  return '<i class="'+(secondary?'other':'actual')+'" style="top:'+Math.min(y(v),y(0))+'%;height:'+Math.abs(y(v)-y(0))+'%"></i>'
 }
 const plot=rows.map((r,j)=>{
  const detail=[r.end,legend+' '+fmt(r[k],k),peer?peerName+' '+fmt(r[peer],k):''].filter(Boolean).join(' · ')
  return '<button class="col '+(r.future?'future':'')+'" aria-label="'+esc(detail)+'" data-period="'+esc(r.end)+'" data-detail="'+esc(detail)+'" aria-pressed="false">'+bar(r[k],false)+(peer?bar(r[peer],true):'')+'<span>'+esc(r.label)+'</span></button>'
 }).join('')
 const trace=(key,alt)=>{
  let prev=false,d='',dots=''
  rows.forEach((row,i)=>{
   const value=row[key]
   if(money(value)){
    const x=(i+.5)*100/rows.length
    d+=(prev?'L':'M')+x+' '+y(value)
    dots+='<i class="knot" style="left:'+x+'%;top:'+y(value)+'%"></i>'
   }
   prev=money(value)
  })
  return '<div class="trace '+(alt?'second':'')+'"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>'+dots+'</div>'
 }
 const style=fin.style==='trend'
 const overlay=style?trace(k,false)+(peer?trace(peer,true):''):''
 const toggle='<button data-fin="plot" class="ico" title="Switch chart type" aria-label="Show '+(style?'columns':'trend')+' for '+esc(title)+'">'+ico(style?'BarChart3':'ChartSpline')+'</button>'
 const lines=[[legend,r=>fmt(r[k],k)+(r.calc?.includes(k)?'<sup title="Derived from cumulative totals">*</sup>':''),'emph']]
 if(peer)lines.push([peerName,r=>fmt(r[peer],k)],[peerName==='Consensus'?'Surprise':'Vs '+peerName.toLowerCase(),r=>finChange(movePct(r[k],r[peer]))])
 if(!percentages.includes(k)&&k!=='cap')lines.push(['Growth YoY',r=>finChange(movePct(r[k],r.prev?.[k]))])
 return '<article class="f-chart '+(style?'trend ':'')+(hue||(['r','p','v'].includes(k)?'amber':'blue'))+'"><div class="ftop"><h3>'+esc(title)+'</h3><span class="f-unit">'+esc(percentages.includes(k)?'%':k==='s'?'Shares':unit+(k==='e'||k==='v'?' / share':''))+'</span>'+toggle+'</div><div class="chartread" aria-live="polite"></div><div class="plotspace"><div class="bars">'+grid+plot+overlay+'</div></div><div class="f-legend"><span>'+legend+'</span>'+(peer?'<span>'+peerName+'</span>':'')+(rows.some(r=>r.future)?'<span class="pattern">Forward</span>':'')+'</div>'+(noTable?'':table(rows,lines,unit))+extra+'</article>'
}
function options(keys,rows,attr,selected){
 return '<div class="f-select"><select aria-label="Chart metric" data-field="'+attr+'">'+keys.map(k=>'<option value="'+k+'" '+(k===selected?'selected':'')+' '+(rows.some(r=>money(r[k]))?'':'disabled')+'>'+labels[k]+'</option>').join('')+'</select>'+ico('ChevronDown')+'</div>'
}
function statements(rows){
 const stat=fin.tab==='statistics'
 const keys=stat?['net','gross','op','growth','rd','lev','cash']:groupsFin[fin.statement]
 const field=stat?'stat':'metric'
 if(!keys.includes(fin[field])||!rows.some(r=>money(r[fin[field]])))fin[field]=keys.find(k=>rows.some(r=>money(r[k])))||keys[0]
 const sub=stat?'':chips('statement',Object.fromEntries(Object.keys(groupsFin).map(v=>[v,v])),fin.statement)
 return '<div class="subbar">'+sub+options(keys,rows,field,fin[field])+'</div>'+barChart(rows,fin[field],{noTable:true,legend:stat||fin[field]==='free'?'Calculated':'Reported'})+table(rows,fieldLines(keys),stat?'Percent':company().unit)+(stat?'':'<p class="f-muted">* Derived from cumulative amounts for the same fiscal year. Free cash flow equals operating cash flow less capital expenditure.</p>')
}
function segments(d){
 const opts={segment:'Business',revenue:'Geography'}
 const available=Object.keys(opts).filter(k=>d[k]?.length)
 if(!available.length)return empty('No reconciled segment split in this snapshot.')
 if(!available.includes(fin.side))fin.side=available[0]
 const list=d[fin.side],idx=fin.year&&list.findIndex(v=>v[0]===fin.year)>=0?list.findIndex(v=>v[0]===fin.year):list.length-1
 const [year,items]=list[idx],base=d.y.find(r=>r.end===year).r
 const old=Object.fromEntries(list[idx-1]?.[1]||[])
 const pieces=items.slice().sort((a,b)=>b[1]-a[1])
 const hues=['#9485ff','#ffae83','#39dbbe','#6abafa','#ec86bc','#f4cb77','#bbb4ff','#8290aa']
 const share=v=>v/base*100
 let start=0
 const slices=pieces.map(([label,v],i)=>{
  const part=share(v)
  const slice='<circle cx="100" cy="100" r="78" fill="none" stroke="'+hues[i%8]+'" stroke-width="28" pathLength="100" stroke-dasharray="'+Math.max(0,part-.32)+' 100" stroke-dashoffset="'+(-start)+'" data-slice="'+i+'"/>'
  start+=part
  return slice
 }).join('')
 const ring='<div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true">'+slices+'</svg><div><small>Revenue · '+d.unit+'</small><strong>'+fmt(base)+'</strong></div></div>'
 return '<div class="subbar">'+chips('side',opts,fin.side,Object.keys(opts).filter(k=>!available.includes(k)))+chips('year',Object.fromEntries(list.map(([day])=>[day,day.slice(0,4)])),year)+'</div><article class="mix"><div class="ftop"><h3>Revenue by '+opts[fin.side].toLowerCase()+'</h3><span>'+year+' · '+d.unit+'</span></div><div class="composition">'+ring+'<div><div class="mixrow mixlabels"><span>Breakdown</span><span>Revenue</span><span>Share</span><span>Prior split Δ</span></div>'+pieces.map(([name,v],i)=>'<div tabindex="0" data-slice="'+i+'" class="mixrow"><span><i style="background:'+hues[i%8]+'"></i>'+esc(name)+'</span><span>'+fmt(v)+'</span><span>'+fmt(share(v))+'%</span><span>'+finChange(movePct(v,old[name]))+'</span></div>').join('')+'</div></div></article><p class="f-muted">Revenue change compares matching labels with the previous available breakdown. Rounding can affect totals. Source · MetricsHour</p>'
}
const teslaIR='https://ir.tesla.com/press-release/earnings-consensus-'
const nvidiaIR=q=>'https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-'+q+'-Quarter-Fiscal-2027/default.aspx'
const published={
 TSLA:{q:{name:'Consensus',records:{'2025-12':[.30,24.493],'2026-03':[.16,21.417],'2026-06':[.36,27.584],'2026-09':[.23,28.341]},links:['fourth-quarter-2025','first-quarter-2026','second-quarter-2026','third-quarter-2026'].map((v,i)=>[teslaIR+v,['Q4 2025','Q1 2026','Q2 2026','Q3 2026'][i]])},y:{name:'Consensus',records:{'2026-12':[.90,107.13]},links:[[teslaIR+'third-quarter-2026','Tesla consensus · 19 Oct 2026']]}},
 NVDA:{q:{name:'Guidance',records:{'2026-07':[null,91],'2026-10':[null,108],'2027-01':[null,130]},links:['First','Second','Third'].map((q,i)=>[nvidiaIR(q),'Q'+(i+1)+' FY27 outlook'])}},
 AMZN:{q:{name:'Consensus',records:{'2026-09':[1.97,202.22]},links:[['https://www.marketbeat.com/stocks/NASDAQ/AMZN/EARNINGS/','MarketBeat · Q3 2026']]}}
}
function issuer(url,range,period,rev,eps=null){
 return {q:{name:'Guidance',note:'Company outlook · '+range,records:{[period]:[eps,rev]},links:[[url,'Issuer source']]}}
}
Object.assign(published,{
 AAPL:{q:{name:'Consensus',note:'Approximate pre-report analyst averages',records:{'2026-09':[1.99,113.4]},links:[['https://www.cmelitegroup.com/knowledge-hub/apple-earnings-date/','CM Elite · Q4 FY26']]}},
 AMD:issuer('https://newsroom.amd.com/news/amd-reports-third-quarter-2026-earnings/','17B ±3%','2026-12',17),
 META:issuer('https://investor.atmeta.com/investor-news/press-release-details/2026/Meta-Reports-Third-Quarter-2026-Results/','73–76B midpoint','2026-12',74.5),
 MSFT:issuer('https://www.microsoft.com/en-us/Investor/events/fy-2027/earnings-fy-2027-q1','96–97.1B midpoint','2026-12',96.55),
 AVGO:issuer('https://investors.broadcom.com/news-releases/news-release-details/broadcom-inc-announces-fourth-quarter-and-fiscal-year-2026','approximately 38.7B','2027-02',38.7),
 INTC:issuer('https://www.intc.com/news-events/press-releases/detail/1786/intel-reports-third-quarter-2026-financial-results','15–16B midpoint · GAAP EPS','2026-12',15.5,.1)
})
Object.assign(published.AMZN.q,{name:'Estimate',note:'September consensus · December sales guidance midpoint (240–247B)'})
published.AMZN.q.records['2026-12']=[null,243.5]
published.AMZN.q.links.push(['https://ir.aboutamazon.com/news-release/news-release-details/2026/Amazon-com-Announces-Third-Quarter-Results/default.aspx','Amazon outlook'])
const keyEst=()=> 'forecast.'+S.sym+'.'+fin.freq
function project(rows){
 const freq=fin.freq,latest=rows.at(-1)
 const pub=published[S.sym]?.[freq]
 const custom=read(keyEst(),{})||{}
 const results=rows.slice(-5).map(x=>({...x}))
 const future=fin.scenario?3:1
 for(let j=1;j<=future;j++){
  const d=new Date(latest.end+'T00:00:00Z')
  d.setUTCDate(15);d.setUTCMonth(d.getUTCMonth()+(freq==='y'?12:3)*j)
  const end=d.toISOString().slice(0,10)
  const prev=rows.find(r=>Math.abs((Date.parse(end)-Date.parse(r.end))/86400000-365)<28)
  results.push({label:displayPeriod(end,freq)+'E',end:end.slice(0,7),future:true,prev})
 }
 for(let j=0;j<results.length;j++){
  const r=results[j],period=r.end.slice(0,7)
  const values=pub?.records[period]||[]
  for(const [i,k] of ['e','r'].entries()){
   let v=values[i]
   if(money(custom[period]?.[i])){v=custom[period][i];r.manual=true}
   const metric=k+'Est'
   r[metric]=money(v)?v*(k==='r'?1e9:1):null
   if(fin.scenario&&r.future){
    const prior=freq==='y'||rows.length<4?results[j-1]:r.prev
    const p=prior?.[k]??prior?.[metric]
    r[metric]=money(p)?p+Math.abs(p)*(k==='e'?fin.eps:fin.rev)/100:null
   }
  }
 }
 return results
}
// Browser review of official cards on 24 Dec 2026. Results can change between reports.
const cardTicker=sym=>sym==='GOOG'?'GOOGL':sym
const hasCard=sym=>!['ANT','TRI','SPCX','HONA','FER','MDLN'].includes(sym)
function outlook(){
 const sym=cardTicker(S.sym),ticker=sym.toLowerCase(),coverage=consensusMap[sym]
 const card=hasCard(sym)
 const url='https://www.estimize.com/widgets/embed/consensus/'+ticker+(S.light?'':'?theme=dark')
 const alternate=coverage?.status==='consensus'
 const q=getRows(company(),'q').slice(-4)
 const title=card?'Wall Street consensus':'Analyst forecasts'
 const message=!card?'Open Stock Analysis for annual EPS and revenue forecasts for '+sym+'. Estimize had no next-report card for this stock.':sym==='CCEP'?'Estimize showed Wall Street revenue only. Stock Analysis has annual EPS and revenue forecasts.':'The Wall St fields show analyst EPS and revenue. Estimize’s own figures are community estimates.'
 const ext=outLink('https://stockanalysis.com/stocks/'+ticker+'/forecast/','Stock Analysis · Annual EPS & revenue')+outLink('https://finance.yahoo.com/quote/'+sym+'/analysis/','Yahoo Finance · Estimates')
 const frame=card?'<div class="cardframe" tabindex="0" role="region" aria-label="Analyst and community estimates"><iframe title="Estimize consensus for '+sym+'" src="'+url+'" width="100%" height="380" loading="lazy"></iframe></div>':''
 const second=alternate?'<details class="second-feed"><summary>Analyst EPS · Lician</summary><iframe title="'+sym+' earnings and analyst EPS consensus" loading="lazy" width="100%" height="300" src="https://lician.com/embed/earnings/'+ticker+'?theme='+(S.light?'light':'dark')+'"></iframe><small>'+sym+' earnings · Data by '+outLink('https://lician.com/earnings/'+ticker,'Lician')+'</small></details>':''
 return '<section class="outlook '+(card?'':'links-only')+'">'+frame+'<div class="context"><h3>'+title+' · '+sym+'</h3><p class="f-muted">'+message+' Check the fiscal period, currency and accounting basis. Estimize coverage checked 24 Dec 2026.</p>'+
 '<div class="forecast-links">'+(card?outLink(url,'Open Estimize'):'')+ext+'</div>'+second+
 (q.length?'<h4>Recent results · '+company().unit+'</h4>'+table(q,[['Diluted EPS',r=>fmt(r.e,'e')],['Revenue',r=>fmt(r.r,'r')]],'Quarter'):'')+'</div></section>'
}
function earnings(rows){
 const pub=published[S.sym]?.[fin.freq],results=project(rows)
 const next=results.find(r=>r.future)
 const custom=results.some(r=>r.manual)
 const src=custom?'Estimate':pub?.name||'Estimate'
 const prompt=fin.scenario?'Your scenario':src
 const ranges=fin.scenario?'<div class="assumptions">'+[['eps','EPS'],['rev','Revenue']].map(([key,title])=>'<label>'+title+' growth <output>'+fin[key]+'%</output><input type="range" aria-label="'+title+' growth" min="-50" max="100" step="1" data-model="'+key+'" value="'+fin[key]+'"></label>').join('')+'<small>Hypothetical changes to the '+(fin.freq==='q'&&rows.length<4?'prior quarter':'prior year')+' using its absolute value. Periods are approximate.</small></div>':''
 const notes=pub&&results.some(r=>pub.records[r.end.slice(0,7)])?'<div class="f-muted">Archived 23 Dec 2026 · '+(pub.note||(S.sym==='NVDA'?'Nvidia revenue guidance midpoints · Q4 range ±3%':S.sym==='TSLA'?'Tesla-compiled mean analyst estimates · GAAP EPS':'Analyst consensus'))+' '+pub.links.map(x=>outLink(...x)).join(' ')+'</div>':''
 const edit=fin.edit?'<form id="estForm"><div class="editrow"><b>Period end</b><b>EPS</b><b>Revenue · B</b></div>'+results.filter((r,i)=>i<6).map(r=>'<div class="editrow"><span>'+r.label+'</span>'+['e','r'].map((k,i)=>'<input type="number" step="any" '+(i?'min="0"':'')+' max="100000000" aria-label="'+r.label+' '+labels[k]+'" name="'+r.end.slice(0,7)+'_'+i+'" placeholder="'+(pub?.records[r.end.slice(0,7)]?.[i]??'—')+'" value="'+esc(read(keyEst(),{})?.[r.end.slice(0,7)]?.[i]??'')+'">').join('')+'</div>').join('')+'<div class="inline"><button type="submit" class="control">Save in browser</button><button type="button" data-fin="edit" class="control">Cancel</button></div></form>':''
 const action='<div class="subbar">'+(fin.tab==='estimates'?'<div class="f-switch"><button data-fin="published" aria-pressed="'+!fin.scenario+'">Published & saved</button><button data-fin="model" aria-pressed="'+fin.scenario+'">Model growth</button></div>':'<button class="textbtn" data-fin="tab" data-id="estimates">Explore forecasts '+ico('ArrowRight')+'</button>')+'<button data-fin="edit" class="control">'+ico('Plus')+'My estimates</button></div>'
 const has=results.some(r=>money(r.rEst)||money(r.eEst))
 const showNext=money(next.eEst)||money(next.rEst)||fin.scenario
 const heads=!showNext?stats(rows,['e','r','n','net']):'<div class="figures"><div><small>Latest period end</small><strong>'+rows.at(-1).end+'</strong></div><div><small>Next period · approx.</small><strong>'+next.end+'</strong></div><div><small>EPS · '+prompt+'</small><strong>'+fmt(next.eEst,'e')+'</strong></div><div><small>Revenue · '+prompt+'</small><strong>'+fmt(next.rEst)+'</strong></div></div>'
 const detail=(!has&&!fin.scenario?'<p class="f-muted">No archived estimates for these periods. Add your own figures to compare with reported results.</p>':'')+(custom?'<p class="f-muted">Your saved estimates override published amounts in the periods you entered. Clear an input to restore its original value.</p>':'')
 const charts=['e','r'].map(k=>{
  const subset=results.filter(r=>!r.future||money(r[k+'Est']))
  const hasEstimate=subset.some(r=>money(r[k+'Est']))
  return barChart(subset,k,{peer:hasEstimate?k+'Est':null,peerName:fin.scenario?'Estimate¹':src})
 }).join('')
 const card=fin.tab==='estimates'&&!fin.scenario&&!fin.edit?outlook():''
 return action+edit+ranges+card+(card?'<h3 class="f-history">Historical results &amp; saved estimates · '+(fin.freq==='y'?'Annual':'Quarterly')+'</h3>':'')+heads+detail+notes+'<div class="paired">'+charts+'</div>'+(fin.scenario?'<p class="f-muted">¹ Hatched columns use your assumptions. Earlier estimates retain their original source. A missing prior period leaves a gap.</p>':'')
}
function showFinance(reload=false){
 const panel=$('#fund'),d=company(),tab=fin.tab
 const dataset=periods(),rows=dataset.slice(-7),last=rows.at(-1)
 const freq=chips('freq',{y:'Annual',q:'Quarterly'},fin.freq,['y','q'].filter(k=>!d[k].length))
 let body=''
 if(tab==='overview'){
  body=stats(rows,['r','n','e','net'])+barChart(rows,'r',{peer:'n',peerName:'Net income',legend:'Revenue',title:'Revenue and net income',noTable:true})+table(rows,fieldLines(['r','n','e','growth','net']))
 }else if(tab==='statements'||tab==='statistics')body=statements(rows)
 else if(tab==='segments')body=segments(d)
 else if(tab==='earnings'||tab==='estimates')body=earnings(dataset)
 else if(tab==='dividends'){
  const has=rows.some(r=>money(r.v)||money(r.p))
  body=has?['v','p','po'].filter(k=>rows.some(r=>money(r[k]))).map(k=>barChart(rows,k,{legend:k==='po'?'Calculated':'Reported'})).join(''):empty('No cash dividends or per-share declarations in the selected periods. Unavailable data does not establish a zero dividend.')
 }else if(tab==='cap'){
  const points=(d.cap||[]).map(([end,cap])=>({label:end.slice(0,4),end,cap}))
  body=(points.length?barChart(points,'cap',{unit:'USD',legend:'Snapshot',extra:'<p class="f-muted">Selected observations in USD. Dates vary by year. '+outLink('https://www.wikidata.org/wiki/'+d.wiki,'Wikidata')+'</p>'}):empty('Historical capitalisation is unavailable in this snapshot.'))+(rows.some(x=>money(x.s))?barChart(rows,'s',{unit:'Shares'}):'')
 }


 const tabs=Object.entries(sections).map(([key,[label]])=>'<button data-fin="tab" data-id="'+key+'" aria-pressed="'+(tab===key)+'">'+label+'</button>').join('')
 panel.innerHTML='<div class="f-tabs">'+tabs+'</div><div class="f-body"><div class="f-head"><div><h2>'+sections[tab][0]+'</h2><small>'+S.sym+' · '+d.unit+' · '+(tab==='segments'?'Annual disclosures':(fin.freq==='y'?'Year':'Quarter')+' ended '+last.end)+'</small></div>'+(tab==='segments'?'':freq)+'</div>'+body+'<div class="sourcesline"><button class="textbtn" data-fin="method">'+ico('Info')+'Sources · '+(tab==='segments'||tab==='cap'?'23 Dec 2026 snapshot':'Results checked '+(d.checked||'2026-12-23'))+'</button></div></div>'
 const target=panel.querySelector('[aria-pressed=true]')
 const ring=panel.querySelector('.ring')
 if(ring){
  const label=ring.querySelector('small'),value=ring.querySelector('strong')
  const saved=[label.textContent,value.textContent]
  for(const node of panel.querySelectorAll('[data-slice]')){
   node.onpointerenter=node.onfocus=()=>{
    const row=panel.querySelector('.mixrow[data-slice="'+node.dataset.slice+'"]')
    label.textContent=row.children[0].textContent;value.textContent=row.children[2].textContent
    for(const el of panel.querySelectorAll('[data-slice]'))el.classList.toggle('lit',node.dataset.slice===el.dataset.slice)
   }
   node.onpointerleave=node.onblur=()=>{
    label.textContent=saved[0];value.textContent=saved[1]
    for(const el of panel.querySelectorAll('.lit'))el.classList.remove('lit')
   }
  }
 }
 target.parentElement.scrollLeft=Math.max(0,target.offsetLeft-target.parentElement.clientWidth/2+target.offsetWidth/2)


 for(const wrap of panel.querySelectorAll('.tablewrap')){
  const cells=wrap.querySelector('thead tr').cells
  if(cells.length<2)continue
  const fit=Math.max(1,Math.floor((wrap.clientWidth-cells[0].offsetWidth)/cells[1].offsetWidth))
  if(fit<cells.length-1)wrap.scrollLeft=wrap.scrollWidth
 }
 function highlight(button){
  const node=button.closest('.f-chart')
  const group=node.closest('.paired')||node
  for(const chart of group===node?[node]:group.querySelectorAll('.f-chart')){
   const bars=[...chart.querySelectorAll('.col')]
   const match=bars.find(other=>other.dataset.period===button.dataset.period)
   for(const other of bars)other.setAttribute('aria-pressed',String(other===match))
   chart.querySelector('.chartread').textContent=match?.dataset.detail||button.dataset.period+' · No estimate'
   for(const row of (chart.querySelector('table')||chart.nextElementSibling?.querySelector('table'))?.rows||[]){
    for(const cell of row.cells)cell.classList.toggle('period-on',!!match&&cell.cellIndex===bars.indexOf(match)+1)
   }
  }
 }
 for(const node of panel.querySelectorAll('.f-chart')){
  const bars=[...node.querySelectorAll('.col')]
  const table=node.querySelector('table')||node.nextElementSibling?.querySelector('table')
  if(table)table.onpointerover=e=>{
   const i=e.target.closest('td,th')?.cellIndex
   if(i&&bars[i-1])highlight(bars[i-1])
  }
  for(const [i,b] of bars.entries()){
   b.onpointerenter=b.onfocus=b.onclick=()=>highlight(b)
   b.onkeydown=event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return
    event.preventDefault()
    bars[i+(event.key==='ArrowLeft'?-1:1)]?.focus()
   }
  }
  const last=bars.filter(b=>!b.classList.contains('future')).at(-1)||bars.at(-1)
  if(last)highlight(last)
 }
}
function financeAction(btn){
 const {fin:cmd,id}=btn.dataset
 if(cmd==='method'){
  pop('Financial data','<div class="about"><div><b>Results checked '+(company().checked||'2026-12-23')+'</b>Selected metrics come from <a target="_blank" rel="noopener" href="https://www.sec.gov/search-filings/edgar-application-programming-interfaces">SEC Company Facts</a> in reporting currency. Periods use actual end dates. Data can lag and may be restated. Missing values are shown as dashes. Per-share values can be affected by stock splits. Some EPS values and Anthropic figures come directly from issuer disclosures. See the project notes.</div><div><b>Comparisons</b>Growth compares the same period one year earlier. Differences use the absolute comparison value as denominator. A zero denominator leaves a gap. Cash flow and certain other quarterly figures use the difference between cumulative periods. EPS is never derived that way.</div><div><b>Estimates and scenarios</b>Estimize and Lician load their own figures separately. Availability can change. Estimize community estimates, issuer guidance and hypothetical models have different sources from Wall Street consensus. Archived forecasts, historical market caps and segment breakdowns come from the 23 Dec 2026 snapshot. Saved figures stay in this browser. Model growth is a hypothetical scenario. Forecast dates are approximate. Keep accounting and per-share units consistent when entering estimates.</div><div><b>Other sources</b>Historical market caps are dated Wikidata observations. MetricsHour provides business and geographic splits that reconcile to annual revenue within 1.2%. Provider pages may show different coverage or newer figures.</div></div>')
  return
 }
 if(cmd==='plot'){
  const idx=[...fund.querySelectorAll('[data-fin="plot"]')].indexOf(btn)
  fin.style=fin.style==='bars'?'trend':'bars'
  showFinance()
  fund.querySelectorAll('[data-fin="plot"]')[idx]?.focus({preventScroll:true})
  return
 }
 if(cmd==='tab'){
  fin.tab=id;fin.scenario=false;fin.edit=false
  if(id==='earnings')fin.freq=company().q.some(r=>money(r.e))||!company().y.length?'q':'y'
  if(id==='estimates')fin.freq=published[S.sym]?.q||!company().y.length?'q':'y'
  if(id==='estimates'&&S.sym==='TSLA')fin.freq='y'
  if(id==='dividends'&&company().y.length)fin.freq='y'
 }else if(cmd==='model'||cmd==='published'){fin.scenario=cmd==='model';fin.edit=false}
 else if(cmd==='edit'){fin.scenario=false;fin.edit=!fin.edit;syncRoute()}
 else if(cmd==='freq'||cmd==='statement'||cmd==='side'||cmd==='year'){fin[cmd]=id;fin.edit=false}
 if(cmd==='freq'&&fin.tab==='estimates'){fin.scenario=false}
 if(cmd==='tab'||cmd==='freq'||cmd==='model'||cmd==='published')syncRoute()
 showFinance()
 const next=[...fund.querySelectorAll('[data-fin]')].find(x=>x.dataset.fin===cmd&&x.dataset.id===id)
 next?.focus({preventScroll:true})
 if(cmd==='tab'&&($('#fund').getBoundingClientRect().top<70||innerHeight<960))$('#fund').scrollIntoView({block:'start'})
}
const fund=$('#fund')
fund.addEventListener('click',ev=>{const el=ev.target.closest('[data-fin]');if(el)financeAction(el)})
fund.addEventListener('change',ev=>{
 const field=ev.target.dataset.field
 if(field){fin[field]=ev.target.value;showFinance();fund.querySelector('[data-field]').focus({preventScroll:true})}
})
fund.addEventListener('input',ev=>{
 const key=ev.target.dataset.model
 if(!key)return
 fin[key]=Number(ev.target.value)
 ev.target.parentElement.querySelector('output').textContent=fin[key]+'%'
 const tmp=document.createElement('div')
 tmp.innerHTML=earnings(periods())
 fund.querySelector('.figures').replaceWith(tmp.querySelector('.figures'))
 const dest=fund.querySelectorAll('.f-chart')
 tmp.querySelectorAll('.f-chart').forEach((node,i)=>{dest[i]?.replaceWith(node);const list=node.querySelectorAll('.col');if(list.length)node.querySelector('.chartread').textContent=list[list.length-1].dataset.detail})
})
fund.addEventListener('change',ev=>{const key=ev.target.dataset.model;if(key){syncRoute();showFinance();fund.querySelector('[data-model="'+key+'"]').focus({preventScroll:true})}})
fund.addEventListener('submit',ev=>{
 ev.preventDefault()
 const saved={}
 for(const [key,value] of new FormData(ev.target)){
  if(!value.trim()||!money(+value))continue
  const [dt,i]=key.split('_')
  ;(saved[dt]??=[null,null])[+i]=+value
 }
 if(!write(keyEst(),saved)){toast('Browser storage unavailable');return}
 fin.edit=false;syncRoute();showFinance();toast('Estimates saved for '+S.sym)
})
