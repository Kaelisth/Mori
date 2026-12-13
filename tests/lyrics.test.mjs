import {parseLyrics, combineLyrics} from '../app/lyrics.js'
import {strict as assert} from 'node:assert'
import {test} from 'node:test'
const row = (time, ...lines) => ({time, lines})

test('plain text with BOM, NUL, CRLF and metadata', () => {
  assert.deepEqual(parseLyrics('\ufeff[ar:甲]\r\n[ti:歌名]\r\n\r\n 春天\0\r\n秋天 \r\n'),[row(null,'春天'),row(null,'秋天')])
  assert.deepEqual(parseLyrics('\n[au:test]\n[length:01:33]\n'), [])
  assert.deepEqual(parseLyrics(null), [])
  assert.deepEqual(combineLyrics('','\n', null), [])
})

test('numeric formats and changed order', () => {
  assert.deepEqual(parseLyrics('[01:02:04.02]seven\r[00:23]six\r[0:12:34]five\r［00：10．1］four\n[00:08,3456]three\n[0:03.7]two\n[0:0]one'),[
    row(0,'one'),row(3.7,'two'),row(8.345,'three'),row(10.1,'four'),row(12.34,'five'),row(23,'six'),row(3724.02,'seven')
  ])
})

test('repeat stamps, continuations, offset, sparse lyrics', () => {
  const lyrics = '[00:01.00] [1:01.00]光\\n光芒\nhikari\n\n[00:01.00]光\n[02:03.90]\n[00:04.00] 雨\n[00:04.00]细雨\n[00:04.00]ame\n[offset:+400]'
  assert.deepEqual(parseLyrics(lyrics), [row(.6,'光','光芒','hikari'),row(3.6,'雨','细雨','ame'),row(60.6,'光','光芒','hikari')])
  assert.deepEqual(parseLyrics('[OFFSET: -150 ms]\n[00:00]Intro'), [row(.15,'Intro')])
  assert.deepEqual(parseLyrics('[offset:300]\n[00:00]Intro'),[row(0,'Intro')])
})

test('alternate language stamps together or appended after original', () => {
  assert.deepEqual(parseLyrics('[00:05.13]春\n[00:18]夏\n[00:05.10]春天\n[00:18.05]夏天\n[00:05.10]haru\n[00:18.00]natsu'),[
    row(5.1, '春', '春天', 'haru'),row(18, '夏','夏天','natsu')
  ])
})

test('enhanced word timing + YRC + KRC', () => {
  assert.deepEqual(parseLyrics('[00:04]<00:04.1>Catch <00:04.56>the <00:05.39>rain<00:06.00>'), [row(4,'Catch the rain')])
  assert.deepEqual(parseLyrics('{"t":0,"c":[{"tx":"Composer"}]}\n[2010,3140](2010,132,0)君(2142,100,0)の(2242,1330,0)声'),[row(2.01,'君の声')])
  assert.deepEqual(parseLyrics('[2022,1320]<0,540,0>我<540,780,0>们'),[row(2.022,'我们')])
})

test('sidecars match nearest row even with missing lines', () => {
  const main = '[00:01]α\n[00:05]β\n[00:09]γ'
  const translation = '[00:01.12]甲\n[00:08.7]丙\n[00:15]后记'
  const roman = '[0:1]alpha\n[0:5]beta\n[0:9]gamma'
  assert.deepEqual(combineLyrics(main,translation,roman),[row(1,'α','甲','alpha'),row(5,'β','','beta'),row(9,'γ','丙','gamma')])
  assert.deepEqual(combineLyrics(main,'甲\n乙\n丙'),[row(1,'α','甲'),row(5,'β','乙'),row(9,'γ','丙')])
  assert.deepEqual(combineLyrics('','[00:01]甲',''),[row(1,'甲')])
  assert.deepEqual(combineLyrics('A\nB','甲\n乙'),[row(null,'A','甲'),row(null,'B','乙')])
})

test('empty markers do not create empty rows', () => {
  assert.deepEqual(parseLyrics('[00:00.00]\n[00:01.00]Somewhere\n[00:10.00]\n[00:15.20]home'),[row(1,'Somewhere'),row(15.2,'home')])
})

test('large lyric files and no shared mutable rows', () => {
  const long = Array.from({length:30000}, (_,i) => '['+Math.floor(i/60)+':'+(i%60)+']'+i).join('\n')
  const rows = combineLyrics(long,long,long)
  assert.equal(rows.length,30000)
  assert.deepEqual(rows[29999],row(29999,'29999'))
  const repeated = combineLyrics('[0:1][0:2]歌','歌1\n歌2')
  assert.deepEqual(repeated,[row(1,'歌','歌1'),row(2,'歌','歌2')])
})

test('a single timestamp before a long plain lyric does not truncate verses', () => {
  assert.deepEqual(parseLyrics('[00:00]\nA\nB\nC\nD'), [row(null,'A'),row(null,'B'),row(null,'C'),row(null,'D')])
})

test('recover missing timing from an aligned translation', () => {
  assert.deepEqual(combineLyrics('春\n夏', '[00:01]春天\n[00:03]夏天'), [row(1,'春','春天'),row(3,'夏','夏天')])
  assert.deepEqual(combineLyrics('春\n夏', '[00:01]春天'), [row(null,'春','春天'),row(null,'夏')])
})
