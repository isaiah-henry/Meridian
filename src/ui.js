const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q))
const ico=(name)=>'<svg class="luc" aria-hidden="true" viewBox="0 0 24 24">'+art[name]+'</svg>'
const logo=s=>logos[s]?'<svg class="mark" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="'+logos[s]+'"/></svg>':''
$$('[data-icon]').forEach(x=>x.outerHTML=ico(x.dataset.icon))
const groups=['Semiconductors','Software','Hardware & media','Consumer','Industry & energy','Healthcare']
const decimals=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const f=x=>decimals.format(x)
const pct=x=>(x>0?'+':x<0?'−':'')+f(Math.abs(x))+'%'
const color=x=>x>0?'positive':x<0?'negative':'neutral'
const sign=x=>(x>0?'+':x<0?'−':'')+f(Math.abs(x))
const clamp=(lo,x,hi)=>Math.max(lo,Math.min(hi,x))
const root=document.documentElement, map=$('#map'),studio=$('#studio'),rail=$('#directory'),modal=$('#dialog')
const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('meridian.ui.'+k))??fallback}catch{return fallback}}
const write=(k,v)=>{try{localStorage.setItem('meridian.ui.'+k,JSON.stringify(v));return true}catch{return false}}
/*ATLAS*/
let lastAnnounce,rank=[],opt=[],optPos=0,returnFocus=null
function toast(msg){
 clearTimeout(lastAnnounce);$('#notice').textContent=msg
 lastAnnounce=setTimeout(()=>$('#notice').textContent='',2600)
}
function theme(){
 root.classList.toggle('light',S.light)
 $('[data-do="theme"]').innerHTML=ico(S.light?'Moon':'Sun')
 $('[data-do="theme"]').setAttribute('aria-label',S.light?'Use dark mode':'Use light mode')
}
function breadthDraw(){
 let [p,n,m]=breadth
 const one=(v,ix,cls,lbl)=>'<button aria-pressed="'+(S.filter===ix)+'" class="'+(S.filter===ix?'active':'')+'" data-direction="'+ix+'" title="Filter directory by direction"><b class="'+cls+'">'+v+'</b>'+lbl+'</button>'
 $('.breadth').innerHTML=one(p,1,'positive','Up')+'<div class="breadth-line" aria-hidden="true"><i class="positive" style="flex:'+p+'"></i><i class="neutral" style="flex:'+n+'"></i><i class="negative" style="flex:'+m+'"></i></div>'+one(m,-1,'negative','Down')+one(n,2,'neutral','Flat')
}
function fillRail(){
 rank=updateRank()
 const h=rail.scrollTop,focused=rail.contains(document.activeElement)?document.activeElement.dataset.open:null
 $('.all').classList.toggle('active',S.rail==='all');$('.watch').classList.toggle('active',S.rail==='watch')
 $('#wc').textContent=S.stars.size
 $('.all').textContent=S.group<0?'Movers':'Group'
 const header=['Ticker','Price',S.span]
 $$('[data-sort]').forEach((b,i)=>{
  const active=S.sort===b.dataset.sort
  b.classList.toggle('active',active)
  b.innerHTML=header[i]+(active?ico(S.dir>0?'ArrowUp':'ArrowDown'):'')
 })
 let html=''
 for(const r of rank){
  const selected=r.sym===S.sym&&S.view==='studio',peer=r.sym===S.peer&&S.view==='studio',v=r.move
  html+='<button title="'+esc(r.name)+'" class="row '+(selected?'selected':peer?'peer':'')+'" data-open="'+r.sym+'"><span class="coin">'+(logo(r.sym)||r.sym[0])+'</span><span class="nm"><b>'+r.sym+(S.stars.has(r.sym)?ico('Star'):'')+'</b><small>'+r.name+'</small></span><span>'+price(r)+'</span><span class="'+color(v)+'">'+displayMove(r)+'</span></button>'
 }
 rail.innerHTML=html||'<div class="empty">'+(S.filter?'No stocks match this filter<button class="control" data-do="clear">Clear filter</button>':'Save a stock in Studio to see it here<button class="control" data-do="search">Find a stock</button>')+'</div>'
 rail.scrollTop=h
 if(focused)rail.querySelector('[data-open="'+focused+'"]')?.focus({preventScroll:true})
 $('#scope').textContent=rank.length+' '+(rank.length===1?'stock':'stocks')
 $('.railfoot [data-do="clear"]').hidden=!S.filter&&S.group<0
 $('[data-do="order"]').innerHTML=(({abs:'Absolute move',sym:'Ticker',move:S.span+' change',price:'Price'})[S.sort])+ico('ArrowDownUp')
}
function mark(sym,on){
 for(const el of $$('[data-open="'+sym+'"]'))el.classList.toggle('hot',on)
}
function expandIcon(){
 $('.workspace').classList.toggle('full',S.wide)
 $$('.expand').forEach(b=>{b.innerHTML=ico(S.wide?'Minimize2':'Maximize2');b.setAttribute('aria-label',S.wide?'Restore sidebar':'Expand workspace')})
}
const baseUrl=()=>location.href.split(/[?#]/)[0]
const route=()=>S.view==='atlas'?'':'#'+S.sym+(S.peer?'/'+S.peer:'')+(S.mode==='financials'?'/financials/'+fin.tab+'/'+fin.freq+(fin.scenario?'/model/'+fin.eps+'/'+fin.rev:''):'')
function syncRoute(){try{history.replaceState(null,'',location.pathname+route())}catch{}}
/*TAPE*/
/*FINANCE*/
function showChart(force=false){
 const chart=S.mode==='chart'
 const header=$('#chartbar')
 header.innerHTML='<div class="railnav"><button data-do="chart" class="'+(chart?'active':'')+'">'+ico('ChartCandlestick')+'Chart</button><button data-do="financials" class="'+(!chart?'active':'')+'">'+ico('Sheet')+'Financials</button></div><div class="inline">'+(chart?(S.peer?'<button class="ico" data-do="swap" title="Swap stocks" aria-label="Swap stocks">'+ico('ArrowDownUp')+'</button><button data-do="compare" class="control">vs '+S.peer+ico('ChevronDown')+'</button><button class="ico" data-do="solo" aria-label="Remove comparison">'+ico('X')+'</button>':'<button data-do="compare" class="control">'+ico('Plus')+'Compare</button>'):'')+'<button class="ico expand" data-do="expand" title="Expand or restore workspace"></button></div>'
 $('.workspace').classList.toggle('financial',!chart)
 $('#chart').hidden=!chart;fund.hidden=chart
 expandIcon()
 if(chart){
  fund.replaceChildren()
  renderTape()
 }else{
  clearTape()
  showFinance(force)
 }
}
function studioBuild(){
 const r=index.get(S.sym),star=S.stars.has(S.sym)
 $('#identity').innerHTML='<div class="topname"><button class="ico back" data-do="atlas" title="Back to Atlas" aria-label="Back to Atlas">'+ico('ArrowLeft')+'</button><div class="brandbox">'+(logo(r.sym)||r.sym[0])+'</div><div class="brandcopy"><h1>'+r.sym+'</h1><span class="company">'+r.name+' <span class="exchange"> · Nasdaq · USD</span></span></div></div><div class="inline"><button data-do="star" class="control '+(star?'starred':'')+'" title="Toggle watchlist (S)" aria-label="Save to watchlist" aria-pressed="'+star+'">'+ico('Star')+'<span>'+(star?'Saved':'Watchlist')+'</span></button><button class="ico" data-do="share" aria-label="'+(location.protocol==='file:'?'Copy search command':'Copy view link')+'" title="'+(location.protocol==='file:'?'Copy search command':'Copy view link')+'">'+ico('ExternalLink')+'</button></div>'
 showChart()
 showNews()
}
function paint(){
 const isAtlas=S.view==='atlas'
 if(isAtlas){
  $('.workspace').classList.remove('financial')
  fund.replaceChildren();clearTape();$('#stories').replaceChildren()
 }
 $('.heading').hidden=!isAtlas;$('#identity').hidden=isAtlas
 $('.rail').hidden=!isAtlas;$('#news').hidden=isAtlas
 $('#atlas').hidden=!isAtlas;studio.hidden=isAtlas
 $('.breadth').hidden=!isAtlas
 $('.workspace').classList.toggle('studying',!isAtlas)
 $('.primary').classList.toggle('research',!isAtlas)
 $('nav [data-do="atlas"]').setAttribute('aria-current',isAtlas)
 $('nav [data-do="studio"]').setAttribute('aria-current',!isAtlas)
 $('.stamp').innerHTML=ico('CalendarDays')+'<span>Close</span> '+dayLabel(tape.date).slice(0,-5)
 $('#note').textContent='Close · '+dayLabel(tape.date)+' · USD'+(isAtlas?S.group>=0?' · '+groups[S.group]+' · '+groupSets[S.group].length+' stocks':' · Top three movers per group · Select a group to see all':' · Daily bars')
 document.title='Meridian · '+(isAtlas?'Nasdaq-100':S.sym+(S.peer?' vs '+S.peer:''))
 if(isAtlas){
  mapBuild();breadthDraw()
  fillRail()
 }else studioBuild()
 expandIcon()
 orbitBuild()
 syncRoute()
}
function reveal(){
 const pane=S.view==='atlas'?$('#atlas'):studio
 pane.classList.remove('mounted')
 requestAnimationFrame(()=>pane.classList.add('mounted'))
}
let lastSource=null,returnY=0,returnWide=false,returnRail=0
function openStock(ticker,versus=null){
 if(!index.has(ticker))return
 if(S.view==='atlas'){
  if(S.span!=='1D')interval=S.span
  lastSource=document.activeElement
  returnRail=rail.scrollTop;returnY=scrollY;returnWide=S.wide;S.wide=false
 }
 const source=dock.querySelector('[data-ticker="'+ticker+'"]')
 const origin=source?.getBoundingClientRect()
 S.sym=ticker;S.peer=versus!==ticker&&index.has(versus)?versus:null
 const keep=S.view==='studio'&&S.mode==='financials'&&!versus
 S.view='studio';S.mode=keep?'financials':'chart'
 fin.edit=false;fin.scenario=false;fin.eps=0;fin.rev=0;fin.year=null
 paint();reveal()
 $('#identity h1').setAttribute('tabindex','-1');$('#identity h1').focus({preventScroll:true})
 window.scrollTo(0,0)
 if(origin?.width&&origin.top>=0&&!paused&&!reduceMotion.matches){
  const dest=dock.querySelector('.token')
  const box=dest.getBoundingClientRect()
  if(box.width){
   const dx=origin.x+origin.width/2-box.x-box.width/2,dy=origin.y+origin.height/2-box.y-box.height/2
   dest.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+origin.width/box.width+')'},{transform:'translate(0,0) scale(1)'}],{duration:520,easing:'cubic-bezier(.22,1,.36,1)'})
  }
 }
}
function back(reset){
 if(reset)returnWide=false
 S.view='atlas';S.wide=returnWide
 if(reset){measure('1D');S.span='1D';S.group=-1;S.filter=0;S.rail='all';S.wide=false;returnY=0}
 const target=lastSource?.dataset.open,fromList=rail.contains(lastSource),fromDock=lastSource?.classList.contains('token')
 paint();reveal()
 if(!reset&&target)(fromDock?dock:fromList?rail:map).querySelector('[data-open="'+target+'"]')?.focus({preventScroll:true})
 rail.scrollTop=reset?0:returnRail;window.scrollTo(0,returnY)
 lastSource=null
}
function ordering(sort){
 S.dir=sort===S.sort?-S.dir:sort==='sym'?1:-1;S.sort=sort;rail.scrollTop=0;fillRail()
}
function clearScope(){S.group=-1;S.filter=0;S.rail='all';rail.scrollTop=0;paint()}
function star(){
 if(S.view!=='studio')return
 const sym=S.sym
 if(S.stars.has(sym))S.stars.delete(sym);else S.stars.add(sym)
 const ok=write('stars',[...S.stars])
 const fav=S.stars.has(sym)
 toast(sym+(fav?' added to watchlist':' removed from watchlist')+(ok?'':' · This session only'))
 let btn=$('[data-do="star"]');btn.classList.toggle('starred',fav);btn.setAttribute('aria-pressed',fav);btn.querySelector('span').textContent=fav?'Saved':'Watchlist'
 fillRail()
}
function closeBox(){
 if(modal.open)modal.close()
 modal.replaceChildren()
 if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true})
 returnFocus=null
}
function pop(title,content){
 if(!modal.open)returnFocus=document.activeElement
 modal.innerHTML='<div class="modhead"><h2>'+title+'</h2><button aria-label="Close" data-do="close" class="ico">'+ico('X')+'</button></div>'+content
 modal.setAttribute('aria-label',title);if(!modal.open)modal.showModal()
}
function info(){
 pop('About Meridian','<div class="about"><div><b>Daily close · '+dayLabel(tape.date)+'</b>Prices are a dated snapshot in USD. Daily ranges include the reported opening trade. Missing days are skipped. Charts use the provider’s historical adjustments. '+outLink('https://huggingface.co/datasets/AlphaDojo/dojo_stock_kline','AlphaDojo daily prices')+' '+outLink('https://github.com/hczhu/TickerTick-API','TickerTick news')+'<br>News links open the original publisher or distributor. News checked '+stampUTC(tape.newsChecked)+'. Publisher timestamps can be approximate. Results checked '+(company().checked||'2026-12-23')+' for '+S.sym+'. Coverage varies.</div><div><b>Reading the map</b>Each group shows its three largest moves by magnitude. Select the group to see every stock. Percentages compare closing prices over 1, 5, 21 or 63 sessions. Groups use an equal-weight average. Mini charts show at least 21 daily closes. The roster uses the 21 Dec 2026 Nasdaq-100 with both Alphabet share classes.</div><div><b>Studio</b>Hover or use arrow keys on the price chart to inspect each day. Click a point to measure from that close. Hover a dated headline to locate its session when visible. Compare shows percentage returns from a common starting date. Financials lists sources and coverage separately.</div><div><b>Privacy</b>Preferences, saved stocks and estimates stay in this browser. Opening Estimates can connect to Estimize and Lician. Shared scenario links include your growth settings.</div><div class="subtle">Unslop by Damir Sokolovsky (@heydamir), CC BY 4.0. Lucide and Simple Icons. Company marks belong to their respective owners.</div></div>')
}
function help(){
 const pairs=[['Search by name, ticker or NVDA vs AMD','/'],['Open command search','⌘ K'],['Compare stocks','P'],['Save a stock in Studio','S'],['Move along a chart','← →'],['Set or clear a price starting point','Enter'],['Back to Atlas or close','Esc']]
 pop('Keyboard shortcuts','<div class="shortcuts">'+pairs.map(([k,h])=>'<div><span>'+k+'</span><kbd>'+h+'</kbd></div>').join('')+'</div>')
}
function search(peer=false){
 if(!modal.open)returnFocus=document.activeElement
 modal.innerHTML='<div class="inline query">'+ico('Search')+'<input id="query" spellcheck="false" autocomplete="off" aria-label="Search stocks" placeholder="'+(peer?'Compare '+S.sym+' with…':'Search stocks or type NVDA vs AMD')+'"><button aria-label="Close" class="ico" data-do="close">'+ico('X')+'</button></div><div id="prompt" class="hint"></div><div class="options"></div>'
 modal.setAttribute('aria-label',peer?'Compare stocks':'Search stocks');if(!modal.open)modal.showModal()
 const input=$('#query');input.focus()
 function results(){
  let q=input.value.trim().toUpperCase()
  const parts=q.split(/\s+(?:VS\.?|VERSUS)\s+|\s*\/\s*/i)
  let a=parts.length===2&&index.get(parts[0])
  let query=a?parts[1]:q
  const matches=shares.filter(r=>r.sym!==(peer?S.sym:a?.sym)&&(r.sym.includes(query)||r.name.toUpperCase().includes(query)))
  if(!matches.length&&query.length>=3&&query.length<28){
   const similar=word=>{
    const row=Array.from({length:query.length+1},(_,i)=>i)
    for(const letter of word){
     let prev=row[0]++
     for(let i=1;i<=query.length;i++){
      const old=row[i]
      row[i]=Math.min(old+1,row[i-1]+1,prev+(query[i-1]!==letter));prev=old
     }
    }
    return row.at(-1)<=(query.length>4?2:1)
   }
   matches.push(...shares.filter(r=>r.sym!==(peer?S.sym:a?.sym)&&[r.sym,...r.name.toUpperCase().split(' ')].some(similar)))
  }
  const score=r=>r.sym===query?-100:r.sym.startsWith(query)&&query?-10:r.name.toUpperCase().startsWith(query)&&query?-5:0
  const anchor=peer?index.get(S.sym):a
  opt=matches.sort((r,b)=>score(r)-score(b)||(anchor?(b.group===anchor.group)-(r.group===anchor.group):0)||(S.view==='atlas'?byMove(r,b):r.sym.localeCompare(b.sym))).slice(0,9).map(r=>({r,a}))
  optPos=0
  $('#prompt').textContent=peer?'Compare with '+S.sym:a?'Compare '+a.sym+' with':!q?'Nasdaq-100 · Type a ticker or company':matches.length+' matching stocks'
  $('.options').innerHTML=opt.length?opt.map(({r,a},i)=>'<button class="choice '+(!i?'active':'')+'" data-option="'+i+'"><b><span class="searchmark">'+(logo(r.sym)||r.sym[0])+'</span>'+r.sym+'</b><span>'+(a?a.sym+' vs ':'')+r.name+'</span>'+(S.view==='atlas'?'<span class="'+color(r.move)+'">'+displayMove(r)+'</span>':ico('ChevronRight'))+'</button>').join(''):'<div class="empty">No matching Nasdaq-100 stock</div>'
 }
 function choose(i){
  let o=opt[i];if(!o)return
  closeBox()
  if(peer)openStock(S.sym,o.r.sym)
  else if(o.a)openStock(o.a.sym,o.r.sym)
  else openStock(o.r.sym)
 }
 input.oninput=results
 input.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();choose(optPos)}
  if((e.key==='ArrowDown'||e.key==='ArrowUp')&&opt.length){
   e.preventDefault();optPos=(optPos+opt.length+(e.key==='ArrowDown'?1:-1))%opt.length
   $$('.choice').forEach((x,i)=>x.classList.toggle('active',i===optPos))
   $$('.choice')[optPos].scrollIntoView({block:'nearest'})
  }
 }
 $('.options').onclick=e=>{const x=e.target.closest('[data-option]');if(x)choose(+x.dataset.option)}
 results()
}
async function share(){
 const what=S.sym+(S.peer?' vs '+S.peer:'')
 const hash=route()
 const offline=location.protocol==='file:'
 const value=offline?what:baseUrl()+hash
 try{
  await navigator.clipboard.writeText(value)
  toast(offline?'Copied · '+what:'View link copied')
 }catch{
  pop(offline?'Copy search command':'Copy view link','<div class="about"><input readonly aria-label="Comparison" id="shareValue"></div>')
  $('#shareValue').value=value;$('#shareValue').select()
 }
}
function action(k){
 switch(k){
  case 'motion':paused=!paused;write('still',paused);motion();break
  case 'compact':compact=!compact;write('compact',compact);orbitBuild();break
  case 'home':back(true);break
  case 'atlas':if(S.view!=='atlas')back(false);else clearScope();break
  case 'studio':if(S.view!=='studio')openStock(S.sym,S.peer);break
  case 'expand':S.wide=!S.wide;expandIcon();break
  case 'unzoom':S.group=-1;S.filter=0;paint();break
  case 'all':case 'watch':S.rail=k;S.filter=0;rail.scrollTop=0;fillRail();break
  case 'order':ordering(S.sort==='abs'?'move':'abs');break
  case 'clear':clearScope();break
  case 'earn':fin.tab='earnings';fin.freq=company().q.length?'q':'y';fin.scenario=false;fin.edit=false;action('financials');break
  case 'solo':openStock(S.sym);break
  case 'swap':if(S.peer)openStock(S.peer,S.sym);break
  case 'chart':case 'financials':
   if(S.mode!==k){
    S.mode=k;showChart();reveal();syncRoute()
    $('#chartbar [data-do="'+k+'"]').focus({preventScroll:true})
    if(k==='financials'&&innerHeight<920)$('#workspace').scrollIntoView({behavior:paused||reduceMotion.matches?'auto':'smooth'})
   }
   break
  case 'star':star();break
  case 'theme':S.light=!S.light;write('light',S.light);theme();paint();break
  case 'search':search();break
  case 'compare':search(true);break
  case 'help':help();break
  case 'about':info();break
  case 'share':share();break
  case 'close':closeBox();break
 }
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return
 const d=b.dataset
 if(d.do)action(d.do)
 else if(d.span){S.span=d.span;measure(d.span);rail.scrollTop=0;paint();$('#horizon .active').focus({preventScroll:true})}
 else if(d.open)openStock(d.open)
 else if(d.group!=null){S.group=+d.group;S.rail='all';S.filter=0;rail.scrollTop=0;paint();reveal()}
 else if(d.direction){S.filter=S.filter===+d.direction?0:+d.direction;S.rail='all';S.group=-1;if(S.wide){S.wide=false;expandIcon()}rail.scrollTop=0;paint();if(innerWidth<=850&&S.filter)$('.rail').scrollIntoView({block:'start'})}
 else if(d.sort)ordering(d.sort)
})
map.addEventListener('pointermove',e=>{
 if(paused||reduceMotion.matches||e.pointerType==='touch')return
 const el=e.target.closest('.tile')
 if(!el)return
 const b=el.getBoundingClientRect()
 el.style.setProperty('--mx',(e.clientX-b.x)+'px')
 el.style.setProperty('--my',(e.clientY-b.y)+'px')
})
document.addEventListener('pointerover',e=>{const t=e.target.closest('[data-open]');if(t&&S.view==='atlas')mark(t.dataset.open,true)})
document.addEventListener('pointerout',e=>{const t=e.target.closest('[data-open]');if(t&&!t.contains(e.relatedTarget))mark(t.dataset.open,false)})
modal.addEventListener('click',e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeBox()}})
modal.addEventListener('cancel',e=>{e.preventDefault();closeBox()})
document.addEventListener('keydown',e=>{
 if(modal.open||e.defaultPrevented||e.target.closest('input,select,textarea'))return
 let key=e.key.toLowerCase()
 if((e.metaKey||e.ctrlKey)&&key==='k'){e.preventDefault();search();return}
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(key==='escape'){if(clearAnchor){clearAnchor();return}if(S.wide)action('expand');else if(S.view==='studio')back(false);else if(S.group>=0||S.filter)clearScope();return}
 if(key==='?'||key==='/'){e.preventDefault();key==='?'?help():search();return}
 if(key==='s'&&!e.repeat)star()
 if(key==='p')search(S.view==='studio')
})
/*ORBIT*/
let prevWidth=innerWidth
new ResizeObserver(()=>{
 if(prevWidth!==innerWidth&&S.view==='atlas'&&S.group>=0){mapBuild()}
 prevWidth=innerWidth;redrawSilk()
}).observe($('.mast'))
function loadRoute(){
 const params=new URLSearchParams(location.search)
 const raw=params.get('symbol')||''
 const [first,second,third]=location.hash.slice(1).split('/')
 const stock=(raw||first).replace(/^NASDAQ:/i,'').toUpperCase()
 if(index.has(stock)){
  S.view='studio';S.sym=stock;S.peer=index.has(second)&&second!==stock?second:null
  S.mode=[second,third].includes('financials')?'financials':'chart'
  const path=location.hash.split('/'),idx=path.indexOf('financials')
  if(idx>0){
   fin.tab=Object.hasOwn(sections,path[idx+1])?path[idx+1]:'overview'
   fin.freq=path[idx+2]==='q'?'q':'y'
   fin.scenario=fin.tab==='estimates'&&path[idx+3]==='model'
   fin.eps=clamp(-50,Math.round(Number(path[idx+4]))||0,100)
   fin.rev=clamp(-50,Math.round(Number(path[idx+5]))||0,100)
  }
 }else S.view='atlas'
 paint()
}
window.addEventListener('hashchange',loadRoute)

theme();loadRoute()
