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
const template=read('src/index.html')
 .replace('/*CSS*/',()=>read('src/style.css')+'\n'+read('src/puzzle.css'))
 .replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
function render(mode){
  const game=mode==='puzzle'
  const scripts=game?['shared','puzzle']:['shared','app','stickers']
  let html=template
    .replace(/<!--(color|puzzle)-->([\s\S]*?)<!--\/\1-->/g,(_,name,content)=>name===mode?content:'')
    .replace('/*APP*/',()=>scripts.map(name=>read('src/'+name+'.js')).join('\n'))
  if(game)html=html.replace('<body>','<body class="playing">').replace('지호의 스케치북','지호의 퍼즐놀이')
  else if(!data.some(p=>p.color||p.pair))html=html.replace(/<a href="puzzle.html".*?<\/a>/,'')
  return html
}
const color=render('color')
fs.writeFileSync('dist/color.html',color)
fs.writeFileSync('dist/puzzle.html',render('puzzle'))
// Keep old home-screen bookmarks working without mounting both games.
fs.writeFileSync('dist/index.html',color.replace('</head>',`<script>
function legacyPuzzle(){if(location.hash==='#puzzle')location.replace('puzzle.html')}
legacyPuzzle()
window.addEventListener('hashchange',legacyPuzzle)
</script></head>`))
console.log('도안 '+data.length+'개 → dist/index.html, color.html, puzzle.html')
