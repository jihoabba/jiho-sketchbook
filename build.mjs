import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {collect} from './catalog.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const single=process.argv.includes('--single')
const read=file=>fs.readFileSync(file,'utf8')
function list(dir=''){
  const files=fs.readdirSync('images/'+dir,{withFileTypes:true})
  return files.flatMap(f=>f.isDirectory()?list(dir+f.name+'/'):f.isFile()?[dir+f.name]:[])
}
const data=collect(list())
const mime={svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'}
fs.rmSync('dist',{recursive:true,force:true})
fs.mkdirSync('dist/images',{recursive:true})
for(const item of data){
  for(const key of ['line','pair','color']){
    if(!item[key]) continue
    const buf=fs.readFileSync('images/'+item[key])
    const ext=item[key].split('.').pop().toLowerCase()
    const tag=createHash('sha256').update(buf).digest('hex').slice(0,20)
    if(key!=='color') item.revision=tag
    const url='images/'+tag+'.'+ext
    if(single) item[key]='data:'+mime[ext]+';base64,'+buf.toString('base64')
    else {fs.writeFileSync('dist/'+url,buf); item[key]=url}
  }
}
const html=read('src/index.html')
 .replace('/*CSS*/',()=>read('src/style.css')+'\n'+read('src/puzzle.css'))
 .replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
 .replace('/*APP*/',()=>read('src/app.js')+'\n'+read('src/stickers.js')+'\n'+read('src/puzzle.js'))
fs.writeFileSync('dist/index.html',html)
console.log('도안 '+data.length+'개 → dist/index.html')
