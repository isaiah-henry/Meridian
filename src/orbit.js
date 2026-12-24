// Generate the folded horizon at display resolution, only on resize or theme changes.
// Pointer travel moves the three separately lit planes at different depths.
const scene=$('.horizon'), dock=$('.orbit'), preview=$('.study-tip')
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const familiar=['AAPL','MSFT','NVDA','TSLA','AMZN']
let sceneKey='',artKey='',pinned='',frame=0,px=0,py=0,tx=0,ty=0
let compact=read('compact',false)===true,paused=read('still',false)===true
function paintSilk(canvas,layer,w,h){
 const scale=Math.min(2,devicePixelRatio||1,2600/w)
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 const c=canvas.getContext('2d')
 c.scale(scale,scale)
 const palettes=[
  ['#141444','#3939bb','#7e82fd','#a4ccff','#534dce','#2d2489','#15142e'],
  ['#382589','#8372fc','#cecaff','#f4e2ff','#a499ff','#6d5cf1','#28215f'],
  ['#312087','#6f51dd','#d683ed','#ffd2ba','#ee8ebf','#8b61f3','#29265f']
 ]
 const stops=palettes[layer]
 function color(t){
  let s=(stops.length-1)*Math.max(0,Math.min(.999,t)),k=Math.floor(s),a=parseInt(stops[k].slice(1),16),b=parseInt(stops[k+1].slice(1),16)
  return 'rgb('+[16,8,0].map(q=>Math.round(((a>>q)&255)*(1-s+k)+((b>>q)&255)*(s-k))).join(',')+')'
 }
 const lines=Math.min(230,Math.round(h*.79))
 // A section of an undulating folded sheet. Tight folds catch a narrow band of light.
 function y(x,t){
  const z=(x-.30)/.70
  if(layer===0)return .72-.55*z+.18*Math.cos(z*9.5+.4+t*1.1)+.13*Math.sin(14*z+t*.8)+t*.52
  if(layer===1)return .76-.54*z+.185*Math.sin(10*z-.1+t*2.5)+.12*Math.sin(5*z+1.9)+t*(.58+.17*Math.cos(9*z))
  return 1.12-.40*z+.16*Math.cos(8.7*z-1.9-t*1.2)+.22*Math.sin(6*z-.8+t*1.4)+t*(.63+.22*Math.cos(z*12))
 }
 const dx=Math.max(.002,3/w)
 function line(t,reverse){
  const steps=Math.ceil(1/dx)
  for(let j=0;j<=steps;j++){
   const u=(reverse?steps-j:j)/steps,x=.18+.84*u
   c.lineTo(x*w,y(x,t)*h)
  }
 }
 c.lineJoin='round'
 for(let i=0;i<lines;i++){
  const t=i/lines
  const g=c.createLinearGradient(0,0,w,0)
  for(let j=0;j<=24;j++){
   const x=j/24
   const phase=.44+.30*Math.cos(x*16+layer*3.9-t*3.4)+.13*Math.sin(x*7+t*1.5)
   const val=.48+.43*Math.tanh((t-phase)*4.6)+.032*Math.sin(71*t+layer+x*5)
   g.addColorStop(x,color(val))
  }
  c.beginPath();line(t,false);line(t+1/lines,true);c.closePath()
  c.fillStyle=g;c.strokeStyle=g;c.lineWidth=1.1;c.stroke();c.fill()
  if(i%2===0){
   c.beginPath();line(t,false)
   c.strokeStyle='rgba(248,246,255,'+(.035+.16*(1-t)**2)+')'
   c.lineWidth=.55;c.stroke()
  }
 }
 c.beginPath();line(0,false)
 const rim=c.createLinearGradient(w*.35,0,w,0)
 rim.addColorStop(0,'#ffffff00');rim.addColorStop(.46,'#efeeffcd');rim.addColorStop(.66,'#fcfcff44');rim.addColorStop(1,'#ffdbffff')
 c.lineWidth=1.2;c.strokeStyle=rim;c.stroke()
}
function redrawSilk(){
 if(compact)return
 const w=scene.offsetWidth,h=scene.offsetHeight,key=w+'x'+h
 if(!w||!h||artKey===key)return
 artKey=key
 scene.querySelectorAll('canvas').forEach((el,i)=>paintSilk(el,i,w,h))
}
function settle(){
 px+=(tx-px)*.095;py+=(ty-py)*.095
 scene.style.setProperty('--offset',px.toFixed(2)+'px')
 scene.style.setProperty('--lift',py.toFixed(2)+'px')
 frame=Math.abs(tx-px)+Math.abs(ty-py)>.05?requestAnimationFrame(settle):0
}
function drift(x,y){
 tx=x;ty=y
 if(!frame)frame=requestAnimationFrame(settle)
}
function motion(){
 const still=paused||reduceMotion.matches
 root.classList.toggle('still',still)
 if(still||compact)drift(0,0)
 const toggle=$('[data-do="motion"]')
 toggle.hidden=reduceMotion.matches||compact
 toggle.innerHTML=ico(paused?'Play':'Pause')
 toggle.title=paused?'Resume motion':'Pause motion'
 toggle.setAttribute('aria-label',toggle.title)
}
function previewStock(sym){
 if(sym===pinned)return
 pinned=sym
 const r=index.get(sym)
 preview.hidden=!r||compact||S.view!=='atlas'
 if(!preview.hidden){
  preview.innerHTML='<b>'+r.sym+'</b> '+quote(r)+' '+ico('ArrowUpRight')
 }
}
function orbitBuild(){
 const atlas=S.view==='atlas'
 root.classList.toggle('compact',compact)
 root.classList.toggle('researching',!atlas)
 const btn=$('[data-do="compact"]')
 btn.title=compact?'Show full header':'Compact header'
 btn.setAttribute('aria-label',btn.title)
 btn.innerHTML=ico(compact?'ChevronDown':'ChevronUp')
 motion()
 const symbols=atlas?(S.group<0?familiar:groupSets[S.group].slice(0,5).map(r=>r.sym)):[S.sym,...(S.peer?[S.peer]:[])]
 const key=S.view+symbols.join(',')
 previewStock('')
 if(key!==sceneKey){
  sceneKey=key
  dock.innerHTML=symbols.map((sym,i)=>{
   const r=index.get(sym),label=(atlas?'Open ':'')+r.name+(atlas?' in Studio':'')
   const attr=atlas?'button type="button" data-open="'+sym+'" aria-label="'+esc(label)+'"':'div aria-hidden="true"'
   return '<'+attr+' class="token t'+i+'" data-ticker="'+sym+'"><span class="disk"><span>'+(logo(sym)||'<b>'+sym+'</b>')+'</span></span></'+(atlas?'button':'div')+'>'
  }).join('')
 }
 redrawSilk()
}
$('.mast').addEventListener('pointermove',e=>{
 if(paused||compact||reduceMotion.matches||e.pointerType==='touch')return
 const b=e.currentTarget.getBoundingClientRect()
 drift(((e.clientX-b.left)/b.width-.5)*34,((e.clientY-b.top)/b.height-.5)*18)
})
$('.mast').addEventListener('pointerleave',()=>drift(0,0))
for(const event of ['focusin','pointerover','focusout','pointerout'])document.addEventListener(event,e=>{
 if(S.view!=='atlas')return
 const t=e.target.closest('[data-open]')
 if(!t||t.contains(e.relatedTarget))return
 const entering=event==='focusin'||event==='pointerover'
 if(entering||pinned===t.dataset.open)previewStock(entering?t.dataset.open:'')
})
reduceMotion.addEventListener('change',motion)
new IntersectionObserver(([entry])=>scene.classList.toggle('off',!entry.isIntersecting)).observe(scene)
