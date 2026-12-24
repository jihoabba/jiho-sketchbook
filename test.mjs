import {test} from 'node:test'
import assert from 'node:assert/strict'
import {collect} from './catalog.mjs'
test('Korean, mixed formats and macOS normalization',()=>{
 const [a]=collect(['가 족-color.PNG'.normalize('NFD'),'가 족-outline.webp'])
 assert.ok(a.color&&a.line&&a.id==='가 족')
})
test('combined, individual, nested, partial, ignored files',()=>{
 const out=collect(['a-pair.jpeg','b.JPG','c-color.png','.DS_Store','d/e-세트.png','pic-original.jpg','info.txt'],()=>{})
 assert.deepEqual(out.map(x=>x.id),['a','b','d/e'])
 assert.ok(out[0].pair&&out[1].line&&out[2].pair)
})
test('prefer separate files and same stem for unsuffixed outline',()=>{
 const [a]=collect(['1.png','1-pair.jpg','1-color.jpg'])
 assert.ok(a.line&&a.color&&!a.pair)
 assert.equal(collect([]).length,0)
})

test('separate coloring and puzzle documents with reciprocal links', async()=>{
  const {readFileSync}=await import('node:fs')
  await import('./build.mjs')
  const html=name=>readFileSync('dist/'+name+'.html','utf8')
  const color=html('color'),puzzle=html('puzzle')
  assert.match(color,/id="paint"/)
  assert.doesNotMatch(color,/id="board"|function jigsawPieces/)
  assert.match(puzzle,/id="board"/)
  assert.doesNotMatch(puzzle,/id="paint"|function openPage/)
  assert.match(puzzle,/<a href="color.html"/)
  if(html('index').includes('id="switchGame"'))assert.match(color,/<a href="puzzle.html"/)
  assert.match(html('index'),/location.replace\('puzzle.html'\)/)
})
