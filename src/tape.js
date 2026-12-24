const graph=$('#chart')
let clearAnchor=null,locateStory=null
const windows={'1W':5,'1M':21,'3M':63,'6M':126,'1Y':252}
let interval='3M',candles=read('candles',false)===true
const graphResize=new ResizeObserver(()=>plotTape())
function clearTape(){
 clearAnchor=locateStory=null
 graphResize.disconnect()
 graph.replaceChildren()
}
function seriesFor(sym,peer,days){
 const start=tape.sessions.at(-days-1)
 const lookup=peer&&new Map(index.get(peer).bars.map(row=>[row[0],row]))
 return index.get(sym).bars.filter(row=>row[0]>=start&&(!lookup||lookup.has(row[0]))).map(row=>[row,lookup?.get(row[0])])
}
function renderTape(){
 clearTape()
 const maxBars=Math.min(index.get(S.sym).bars.length,S.peer?index.get(S.peer).bars.length:Infinity)
 const longest=Object.keys(windows).find(k=>windows[k]+1>=maxBars)||'1Y'
 if(windows[interval]>windows[longest])interval=longest
 const picks=Object.entries(windows).map(([k,v],i,all)=>{
  const count=maxBars
  return '<button data-window="'+k+'" aria-pressed="'+(interval===k)+'" '+(i&&count<=all[i-1][1]+1&&interval!==k?'disabled':'')+'>'+k+'</button>'
 }).join('')
 graph.innerHTML='<div class="price-top"><div id="quote"></div><div class="price-tools"><div class="f-switch">'+picks+'</div>'+(S.peer?'':'<div class="f-switch">'+['Area','Candlesticks'].map((k,i)=>'<button data-style="'+i+'" title="'+k+'" aria-label="'+k+'" aria-pressed="'+(candles===!!i)+'">'+ico(i?'ChartCandlestick':'ChartSpline')+'</button>').join('')+'</div>')+'</div></div><div class="timeline"><div id="detail"></div><button id="pin" type="button" aria-pressed="false" hidden></button></div><div id="curve" tabindex="0" role="slider" aria-label="Daily price history" aria-valuemin="1"></div><div class="ohlc"></div>'
 graphResize.observe($('#curve'))
 plotTape()
}
graph.addEventListener('click',e=>{
 const el=e.target.closest('button')
 if(!el||el.id==='pin')return
 if(el.dataset.window)interval=el.dataset.window
 else {candles=el.dataset.style==='1';write('candles',candles)}
 renderTape()
 graph.querySelector(el.dataset.window?'[data-window="'+interval+'"]':'[data-style="'+Number(candles)+'"]').focus({preventScroll:true})
})
function plotTape(){
 const host=$('#curve'),w=host?.clientWidth,h=host?.clientHeight
 if(!w||!h||host.drawn===w+'x'+h)return
 host.drawn=w+'x'+h
 const pair=!!S.peer,ohlc=candles&&!pair,rows=seriesFor(S.sym,S.peer,windows[interval]),n=rows.length
 if(n<2){host.textContent='No overlapping sessions.';return}
 const ends=n-1
 const tubes=pair?[0,1]:[0]
 const value=(i,j)=>pair?movePct(rows[i][j][4],rows[0][j][4]):rows[i][0][4]
 const values=rows.flatMap(([b],i)=>ohlc?[b[2],b[3]]:tubes.map(j=>value(i,j)))
 const high=Math.max(...values),low=Math.min(...values),pad=(high-low||1)*.1
 const left=8,right=w-(w<500?58:74),bottom=h-32,base=bottom-Math.round(h*.17),top=12
 const pitch=(right-left)/n,vol=Math.max(...rows.map(r=>r[0][5]))
 const x=i=>+(left+(i+.5)*pitch).toFixed(2)
 const y=v=>+(top+(base-top)*(high+pad-v)/(high-low+2*pad)).toFixed(2)
 const volY=v=>bottom-(bottom-base-6)*v/vol
 const marker=v=>pair?pct(v):f(v)
 const pts=tubes.map(j=>rows.map((_,i)=>(i?'L':'M')+x(i)+','+y(value(i,j))).join(''))
 let svg='<svg aria-hidden="true" width="'+w+'" height="'+h+'"><defs><linearGradient id="stream"><stop stop-color="var(--ice)"/><stop offset=".5" stop-color="var(--lilac)"/><stop offset="1" stop-color="var(--shine)"/></linearGradient><linearGradient id="depth" x2="0" y2="1"><stop stop-color="var(--lilac)" stop-opacity=".46"/><stop offset="1" stop-color="#6656fb" stop-opacity=".015"/></linearGradient></defs>'
 const ticks=w<550?3:Math.min(7,Math.floor(w/120),n-1)
 for(let i=0;i<=ticks;i++){
  const p=Math.round(i*ends/ticks),at=x(p)
  const date=dayLabel(rows[p][0][0]).slice(0,-5)
  svg+='<path class="tick" d="M'+at+' 8V'+bottom+'"/><text x="'+at+'" y="'+(h-7)+'" text-anchor="'+(i===0?'start':i===ticks?'end':'middle')+'">'+date+'</text>'
 }
 for(let i=0;i<=4;i++){
  const v=low+(high-low)*i/4
  svg+='<path class="tick" d="M0 '+y(v)+'H'+right+'"/><text class="ticknum" x="'+(w-1)+'" text-anchor="end" y="'+(y(v)+4)+'">'+marker(v)+'</text>'
 }
 if(pair)svg+='<path d="M0 '+y(0)+'H'+right+'" stroke="var(--muted)" stroke-dasharray="3 5"/>'
 const thickness=Math.max(1,Math.min(22,pitch*.63))
 for(const [[,o,hi,lo,c,v],i] of rows.map(([b],i)=>[b,i])){
  const ink=c>=o?'var(--up)':'var(--down)'
  svg+='<path d="M'+x(i)+' '+bottom+'V'+volY(v)+'" stroke="'+ink+'" opacity=".42" stroke-width="'+thickness+'"/>'
  if(ohlc)svg+='<path d="M'+x(i)+' '+y(hi)+'V'+y(lo)+'" stroke="'+ink+'"/><rect x="'+(x(i)-thickness/2)+'" width="'+thickness+'" y="'+y(Math.max(c,o))+'" height="'+Math.max(1,Math.abs(y(o)-y(c)))+'" rx="1" fill="'+ink+'"/>'
 }
 if(!ohlc){
  svg+='<path d="'+pts[0]+'V'+base+'H'+x(0)+'Z" fill="url(#depth)"/>'
  // Contours beneath the measured line echo the header's folded silk.
  if(!pair)for(let k=1;k<=20;k++){
   const path=rows.map((_,i)=>{
    const depth=k/21,at=y(value(i,0))
    const t=depth+Math.sin(i/n*8+depth*4)*.18*Math.sin(Math.PI*depth)
    return (i?'L':'M')+x(i)+','+(at+(base-at)*t).toFixed(1)
   }).join('')
   svg+='<path d="'+path+'" stroke="url(#stream)" opacity="'+(.2*(1-k/22))+'" stroke-width=".8" fill="none"/>'
  }
  for(const j of tubes.slice().reverse()){
   const ink=j?'var(--peach)':'url(#stream)'
   svg+='<path class="draw" d="'+pts[j]+'" fill="none" stroke="'+ink+'" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/>'
  }
 }
 host.innerHTML=svg+'<g id="pointer"></g></svg>'
 host.setAttribute('aria-valuemax',n)
 let pos=-1,anchor=null
 clearAnchor=null
 const pin=$('#pin')
 pin.hidden=pair
 if(!pair){
  pin.innerHTML=ico('Focus')+'Measure'
  pin.setAttribute('aria-pressed','false')
  pin.title='Click a point or press Enter over the chart to measure a change'
  function toggle(){
   anchor=anchor===null?pos:null
   clearAnchor=anchor===null?null:toggle
   pin.setAttribute('aria-pressed',anchor!==null)
   pin.innerHTML=anchor===null?ico('Focus')+'Measure':ico('X')+'Reset'
   const current=pos
   pos=-1
   inspect(current)
  }
  pin.onclick=()=>{toggle();host.focus({preventScroll:true})}
  host.onclick=e=>{if(e.detail)toggle()}
 }
 locateStory=date=>{
  const i=rows.findIndex(([b])=>b[0]===date)
  if(anchor===null)inspect(i<0?ends:i)
 }
 function inspect(i){
  if(pos===i)return
  pos=i
  const [b,peer]=rows[i],date=dayLabel(b[0]),v=value(i,0),at=x(i),cy=y(v)
  const start=anchor===null?0:Math.min(i,anchor),end=anchor===null?i:Math.max(i,anchor)
  const ref=rows[start][0],last=rows[end][0]
  const ret=movePct(last[4],ref[4]),diff=last[4]-ref[4]
  const day=i?movePct(b[4],rows[i-1][0][4]):null
  const tag=(label,v)=>'<span>'+label+' <b>'+v+'</b></span>'
  $('#quote').innerHTML=pair?tubes.map(j=>'<span class="quote-key">'+(j?S.peer:S.sym)+' <b>'+pct(value(i,j))+'</b></span>').join(''):'<strong>$'+f(last[4])+'</strong><span class="'+color(diff)+'">'+sign(diff)+' ('+pct(ret)+')</span>'
  $('#detail').textContent=dayLabel(ref[0])+' – '+dayLabel(last[0])+'  ·  '+(pair?'Common sessions':anchor===null?'Close in USD':(end-start)+' bars')
  $('.ohlc').innerHTML=pair?tag(S.sym,'$'+f(b[4]))+tag(S.peer,'$'+f(peer[4]))+tag(S.sym+' volume',fmt(b[5])):['O','H','L','C','Vol'].map((k,j)=>tag(k,j===4?fmt(b[5]):f(b[j+1]))).join('')+(day!=null?tag('Day',pct(day)):'')
  host.setAttribute('aria-valuenow',i+1)
  host.setAttribute('aria-valuetext',date+', '+S.sym+' '+f(b[4])+' USD, '+pct(ret)+(pair?', '+S.peer+' '+pct(value(i,1)):''))
  for(const tick of host.querySelectorAll('.ticknum'))tick.style.opacity=Math.abs(Number(tick.getAttribute('y'))-4-cy)<19?'0':'1'
  const labelX=clamp(39,at,right-39)
  const cursor=i===ends?'':'<rect x="'+(labelX-39)+'" y="'+(h-25)+'" width="78" height="25" rx="6" fill="var(--sel)"/><text x="'+labelX+'" y="'+(h-7)+'" text-anchor="middle" style="fill:var(--fg)">'+date.slice(0,-5)+'</text>'
  const region=anchor===null?'':'<rect x="'+x(start)+'" y="4" width="'+(x(end)-x(start))+'" height="'+(bottom-4)+'" fill="var(--lilac)" opacity=".12"/><path d="M'+x(anchor)+' 4V'+bottom+'" stroke="var(--peach)"/><circle cx="'+x(anchor)+'" cy="'+y(value(anchor,0))+'" r="5" fill="var(--peach)"/>'
  $('#pointer').innerHTML=region+cursor+'<path d="M'+at+' 5V'+bottom+'M0 '+cy+'H'+right+'" stroke="var(--amber)" opacity=".55" stroke-dasharray="3 5"/>'+tubes.map(j=>'<circle cx="'+at+'" cy="'+y(value(i,j))+'" r="9" opacity=".23" fill="'+(j?'var(--peach)':'var(--shine)')+'"/><circle cx="'+at+'" cy="'+y(value(i,j))+'" r="4.5" stroke="var(--panel)" stroke-width="1.5" fill="'+(j?'var(--peach)':'var(--shine)')+'"/>').join('')+'<rect x="'+(right+3)+'" y="'+(cy-11)+'" rx="5" width="'+(w-right-3)+'" height="22" fill="var(--amber)"/><text class="flag" text-anchor="middle" x="'+((right+w+3)/2)+'" y="'+(cy+4)+'">'+marker(v)+'</text>'
 }
 host.onpointerdown=host.onpointermove=e=>inspect(clamp(0,Math.floor((e.clientX-host.getBoundingClientRect().left-left)/pitch),ends))
 host.onpointerleave=e=>{if(e.pointerType==='mouse')inspect(ends)}
 host.onkeydown=e=>{
  if(e.key==='Enter'&&!pair){e.preventDefault();pin.click();return}
  const keys={ArrowLeft:pos-1,ArrowRight:pos+1,Home:0,End:ends,ArrowUp:pos+1,ArrowDown:pos-1}
  if(Object.hasOwn(keys,e.key)){e.preventDefault();inspect(clamp(0,keys[e.key],ends))}
 }
 inspect(ends)
}
function stampUTC(value){
 if(!value)return ''
 const dt=new Date(value)
 return dayLabel(value.slice(0,10))+' · '+dt.toISOString().slice(11,16)+' UTC'
}
function showNews(){
 const {bars,close,name}=index.get(S.sym),last=bars.at(-1),daily=movePct(close,bars.at(-2)[4])
 const hi=Math.max(...bars.map(b=>b[2])),lo=Math.min(...bars.map(b=>b[3]))
 const rank=100*(close-lo)/(hi-lo||1)
 const entries=tape.news[S.sym],d=company(),q=getRows(d,d.q.length?'q':'y').at(-1)
 const avg=bars.slice(-21,-1).reduce((n,b)=>n+b[5],0)/Math.min(20,bars.length-1)
 const volumeNote=entries.length?'':'<div class="volume-note"><small>Volume · '+dayLabel(last[0])+'</small><span>'+fmt(last[5])+' shares traded, '+f(Math.abs(last[5]/avg-1)*100)+'% '+(last[5]>=avg?'above':'below')+' the prior 20-session average.</span></div>'
 const line='<button class="result-link" data-do="earn"><small>Period ended · '+dayLabel(q.end)+'</small><span>'+esc(name)+' reported '+fmt(q.r)+' '+d.unit+' in '+(d.q.length?'quarterly':'annual')+' revenue'+(money(q.growth)?', '+(q.growth>=0?'up ':'down ')+f(Math.abs(q.growth))+'% year over year.':'.')+'</span>'+ico('ArrowRight')+'</button>'
 $('#newsTitle').textContent=S.sym+' brief'
 $('#stories').innerHTML='<div class="rangebox"><div><span>'+bars.length+' sessions · Range</span><b class="'+color(daily)+'">'+pct(daily)+' · 1D</b></div><div class="thermo" style="--location:'+rank+'%"></div><div><b>$'+f(lo)+'</b><b>$'+f(hi)+'</b></div></div>'+line+volumeNote+'<h3>News & analysis</h3><div class="feedstamp">Checked '+stampUTC(tape.newsChecked)+'</div>'+entries.map(([date,source,title,url,related,at])=>'<a data-news="'+date+'" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'"><small>'+esc(source)+' · '+(at?stampUTC(at):dayLabel(date))+(related?' · Related':'')+'</small><span>'+esc(title)+'</span>'+ico('ArrowUpRight')+'</a>').join('')+(!entries.length?'<p>No recent indexed headlines for '+S.sym+'.</p>':'')+outLink('https://tickertick.com/','News via TickerTick')+outLink('https://www.nasdaq.com/market-activity/stocks/'+S.sym.toLowerCase()+'/news','More on Nasdaq')
 for(const story of $$('#stories [data-news]')){
  story.onpointerenter=e=>{if(e.pointerType==='mouse')locateStory?.(story.dataset.news)}
  story.onfocus=()=>locateStory?.(story.dataset.news)
  story.onpointerleave=story.onblur=()=>locateStory?.(null)
 }
}
