const spans={'1D':1,'1W':5,'1M':21,'3M':63}
const shares=data.flatMap((group,g)=>group.map(([sym,name])=>{
 const bars=tape.prices[sym]||[]
 return {sym,name,group:g,bars,close:bars.at(-1)?.[4],move:null}
}))
const index=new Map(shares.map(r=>[r.sym,r]))
const groupSets=groups.map((_,g)=>shares.filter(r=>r.group===g))
const byMove=(a,b)=>Math.abs(b.move??0)-Math.abs(a.move??0)||a.sym.localeCompare(b.sym)
const breadth=[0,0,0]
function measure(span){
 const start=tape.sessions.at(-spans[span]-1)
 breadth.fill(0)
 for(const r of shares){
  const prev=r.bars.find(b=>b[0]===start)
  r.move=prev&&r.bars.at(-1)[0]===tape.date?+(100*(r.close/prev[4]-1)).toFixed(2):null
  if(r.move!=null)breadth[1-Math.sign(r.move)]++
 }
 for(const g of groupSets)g.sort(byMove)
}
const stored=read('stars',[])
const S={view:'atlas',group:-1,sym:'NVDA',peer:null,span:'1D',filter:0,rail:'all',sort:'abs',dir:-1,mode:'chart',wide:false,light:read('light',false)===true,stars:new Set(Array.isArray(stored)?stored.filter(x=>index.has(x)):[])}
measure(S.span)
const dayLabel=iso=>new Date(iso+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const displayMove=r=>r.move==null?'—':pct(r.move)
const price=r=>r.close?'$'+f(r.close):'—'
const quote=r=>'<span>'+price(r)+'</span><span class="'+color(r.move)+'">'+displayMove(r)+'</span>'
function spark(values,id){
 if(values.length<2)return ''
 const low=Math.min(...values),range=Math.max(...values)-low||1
 const path=values.map((v,i)=>(i?'L':'M')+(240*i/(values.length-1)).toFixed(2)+' '+(52-44*(v-low)/range).toFixed(2)).join('')
 const contours=Array.from({length:9},(_,k)=>{
  const t=(k+1)/10
  return '<path d="'+values.map((v,i)=>{
   const y=52-44*(v-low)/range
   const z=t+Math.sin(Math.PI*t)*.18*Math.sin(i/values.length*7+t*5)
   return (i?'L':'M')+(240*i/(values.length-1)).toFixed(1)+' '+(y+(68-y)*z).toFixed(1)
  }).join('')+'" fill="none" stroke="currentColor" stroke-width=".7" opacity="'+(.4-.36*t)+'"/>'
 }).join('')
 return '<svg class="cell-trend" viewBox="0 0 240 68" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="s'+id+'" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".45"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'+contours+'<path d="'+path+'V68H0Z" fill="url(#s'+id+')"/><path class="stroke" d="'+path+'" pathLength="1" stroke-linejoin="round" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/></svg>'
}
function tile(r,i){
 const dir=Math.sign(r.move),intensity=clamp(0,Math.abs(r.move||0)/(4*Math.sqrt(spans[S.span])),1)
 const tone=dir>0?'#05df9f':dir<0?'#ff4168':'#8984bf'
 const ink=dir>0?'#80ffdc':dir<0?'#ffb8a3':'#cdc9ff'
 const style='--tone:'+tone+';--ink:'+ink+';--power:'+Math.round(9+intensity*65)+'%;--delay:'+i*22+'ms'
 const tail=r.bars.slice(-Math.max(21,spans[S.span]+1)).map(x=>x[4])
 return '<button class="tile" data-open="'+r.sym+'" style="'+style+'" aria-label="'+esc(r.name)+' '+displayMove(r)+', open Studio"><span class="cell-copy"><span class="cell-brand">'+logo(r.sym)+'<b>'+r.sym+'</b></span><span class="cell-change">'+displayMove(r)+'</span></span>'+spark(tail,r.sym)+'</button>'
}
function mapBuild(){
 const g=S.group,zoom=g>=0
 $('#mapHeading').innerHTML=(zoom?'<button class="ico" aria-label="Back to heatmap" data-do="unzoom">'+ico('ArrowLeft')+'</button>':'')+'<h2>'+(zoom?groups[g]:'Heatmap')+'</h2>'
 $('#horizon').innerHTML=Object.keys(spans).map(k=>'<button data-span="'+k+'" aria-pressed="'+(S.span===k)+'" class="'+(S.span===k?'active':'')+'">'+k+'</button>').join('')
 map.classList.toggle('zoom',zoom)
 if(zoom){
  const rs=groupSets[g],cols=innerWidth<600?(rs.length>18?4:3):Math.min(6,Math.ceil(Math.sqrt(rs.length*1.32)))
  map.style.setProperty('--cols',cols);map.style.setProperty('--rows',Math.ceil(rs.length/cols))
  map.innerHTML=rs.map(tile).join('')
 }else map.innerHTML=groupSets.map((rs,i)=>{
  const moves=rs.map(r=>r.move).filter(Number.isFinite)
  const mean=moves.reduce((a,b)=>a+b,0)/moves.length
  return '<div class="market"><button class="gtitle" data-group="'+i+'" aria-label="View all '+rs.length+' stocks in '+groups[i]+'"><span>'+groups[i]+ico('ChevronRight')+'</span><b class="'+color(mean)+'">'+(moves.length?pct(mean):'—')+'</b></button><div class="tiles">'+rs.slice(0,3).map((r,j)=>tile(r,i*3+j)).join('')+'</div></div>'
 }).join('')
}
function updateRank(){
 const rows=shares.filter(r=>(S.rail==='watch'?S.stars.has(r.sym):S.group<0||r.group===S.group)&&(!S.filter||(S.filter===2?r.move===0:Math.sign(r.move)===S.filter)))
 const val=r=>S.sort==='move'?r.move:S.sort==='abs'?Math.abs(r.move):r.close
 return rows.sort((x,y)=>(S.sort==='sym'?0:(x.move==null)-(y.move==null))||S.dir*(S.sort==='sym'?x.sym.localeCompare(y.sym):val(x)-val(y))||x.sym.localeCompare(y.sym))
}
