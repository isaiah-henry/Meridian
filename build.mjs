import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=(file,encoding='utf8')=>fs.readFileSync(file,encoding)
const json=file=>read('src/'+file+'.json').trim()
const type=[['geist','Geist','100 900'],['plex','Plex','400']].map(([file,family,weight])=>
 '@font-face{font-family:'+family+';font-weight:'+weight+';font-display:swap;src:url(data:font/woff2;base64,'+read('src/'+file+'.woff2','base64')+') format("woff2")}').join('')
const content='const consensusMap='+json('consensus')+';const data='+json('stocks')+',logos='+json('logos')+',art='+json('icons')+';'
const html=read('src/layout.html').replace('/*TYPE*/',()=>type)
 .replace('/*STYLES*/',()=>read('src/ui.css')+'\n'+read('src/finance.css')+'\n'+read('src/orbit.css')+'\n'+read('src/nova.css'))
 .replace('/*CONTENTS*/',()=>content)
 .replace('/*LOGIC*/',()=>read('src/ui.js').replace('/*ATLAS*/',()=> 'const tape='+json('market').replaceAll('<','\\u003c')+';\n'+read('src/atlas.js')).replace('/*TAPE*/',()=>read('src/tape.js')).replace('/*ORBIT*/',()=>read('src/orbit.js')).replace('/*FINANCE*/',()=> 'const financialData='+json('financials').replaceAll('<','\\u003c')+';\n'+read('src/finance.js')))
fs.writeFileSync('index.html',html+'\n<!-- '+read('CREDITS.txt').replaceAll('--',' — ')+' -->\n')
