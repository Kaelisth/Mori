'use strict'
const fs = require('node:fs/promises')
const path = require('node:path')
const assert = require('node:assert/strict')
const {test,before} = require('node:test')
const {scan,lyrics,readLyricFile} = require('../app/files.cjs')
const base=path.resolve('testprofiles')
let root,library,cache
const embedded = '[00:00.123]歌词\n[00:00.900]歌词二'
before(async()=>{
  await fs.mkdir(base,{recursive:true})
  root=await fs.mkdtemp(path.join(base,'files-'))
  library=path.join(root,'曲库')
  cache=path.join(root,'cache')
  await fs.cp(path.join(__dirname,'fixtures','formats'),root,{recursive:true})
  await fs.symlink(library,path.join(library,'link')).catch(()=>{})
})
test('Nine formats, metadata, skipped invalid files and links, stable IDs, duplicate input',async()=>{
  const songs = []
  const n = await scan([library,path.join(library,'x.mp3'),library,path.join(library,'link'),'missing-file'],cache, batch=>songs.push(...batch))
  assert.equal(n,9)
  assert.equal(songs.length,9)
  assert.equal(new Set(songs.map(t=>t.id)).size,9)
  for (const t of songs) {
    assert.match(t.id,/^f[a-f0-9]{32}$/)
    assert.ok(t.duration>.9 && t.duration<1.2,t.format+' duration '+t.duration)
    assert.ok(t.quality.includes('kHz'))
    assert.equal(t.coverPath,'')
    assert.equal(t.lossless,['FLAC','WAV','OGA'].includes(t.format))
    if (!['AAC','OGA'].includes(t.format)) {
      assert.equal(t.title,'夜風',t.format)
      assert.equal(t.artist,'北風')
      assert.equal(t.no,3)
      if (t.format!=='WEBM') {
        assert.equal(t.album,'星夜')
        assert.equal(t.year,2021)
      }
    }
    if (['FLAC','M4A','MP3','OGG','OPUS','WEBM'].includes(t.format)) {
      assert.equal((await lyrics(t)).main,embedded)
    }
  }
  const again = []
  await scan(library,cache,b=>again.push(...b))
  assert.deepEqual(again,songs)
})
test('Content-addressed embedded cover and folder fallback',async()=>{
  const folder = path.join(root,'图像')
  const image = path.join(folder,'Folder.JPG')
  const raw = path.join(folder,'乐人 - 歌.mp3')
  const songs = []
  assert.equal(await scan(folder,cache,b=>songs.push(...b)),3)
  const local = songs.find(s=>s.path===raw)
  assert.equal(local.artist,'乐人')
  assert.equal(local.title,'歌')
  assert.equal(local.album,'图像')
  assert.equal(local.coverPath,image)
  const pair = songs.filter(t=>t.path!==raw)
  assert.equal(pair[0].coverPath,pair[1].coverPath)
  assert.equal(path.dirname(pair[0].coverPath),cache)
  assert.deepEqual(await fs.readFile(pair[0].coverPath),await fs.readFile(image))
})
test('Nested folders, backpressure, callback size, natural ordering, callback error propagation',async()=>{
  const top = path.join(root,'batch')
  const sub = path.join(top,'folder')
  await fs.mkdir(sub,{recursive:true})
  for(let i=1;i<=47;i++) await fs.copyFile(path.join(library,'x.mp3'),path.join(sub,i+'.MP3'))
  let busy=false
  const all = []
  assert.equal(await scan(top,cache,async batch=>{
    assert.equal(busy,false)
    assert.ok(batch.length && batch.length<=20)
    busy=true
    await new Promise(r=>setTimeout(r,5))
    all.push(...batch)
    busy=false
  }),47)
  assert.equal(busy,false)
  assert.equal(all.length,47)
  all.forEach((t,i)=>assert.equal(path.basename(t.path),(i+1)+'.MP3'))
  await assert.rejects(scan(top,cache,async()=>{throw Error('expected')}),/expected/)
})
test('LRC priority and encoding support, missing files',async()=>{
  const main = '[00:00.01]夜空'
  const tr = '中文'
  const ro = 'yozora'
  const sub = path.join(root,'lyrics')
  await fs.mkdir(sub,{recursive:true})
  const track = {path:path.join(sub,'歌手.mp3')}
  await fs.copyFile(path.join(library,'x.mp3'),track.path)
  await fs.writeFile(path.join(sub,'歌手.LRC'),'\ufeff'+main)
  await fs.writeFile(path.join(sub,'歌手.tr.lrc'),Buffer.from('d6d0cec4','hex'))
  await fs.writeFile(path.join(sub,'歌手.romaji.lrc'),Buffer.from('\ufeff'+ro,'utf16le'))
  assert.deepEqual(await lyrics(track),{main,translation:tr,romanization:ro})
  const bigEndian = path.join(sub,'other.lrc')
  await fs.writeFile(bigEndian,Buffer.from('\ufeff'+main,'utf16le').swap16())
  assert.equal(await readLyricFile(bigEndian),main)
  assert.equal(await readLyricFile(path.join(sub,'does not exist')),'')
  assert.deepEqual(await lyrics({path:path.join(sub,'missing.flac')}),{main:'',translation:'',romanization:''})
})
