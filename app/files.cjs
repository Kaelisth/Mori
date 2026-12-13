'use strict'

const fs = require('node:fs/promises')
const path = require('node:path')
const { createHash } = require('node:crypto')

const audio = /\.(?:mp3|flac|wav|aac|m4a|opus|ogg|oga|webm)$/i
const image = /\.(?:jpe?g|png|webp)$/i
const hash = input => createHash('sha256').update(input).digest('hex').slice(0, 32)
const key = name => process.platform === 'win32' ? name.toLowerCase() : name
const clean = s => typeof s === 'string' ? s.replaceAll('\0', '').trim().slice(0, 1024) : ''
const naturalOrder = new Intl.Collator('zh-CN', {numeric:true, sensitivity:'base'}).compare
const positive = n => Number.isFinite(n) && n > 0 ? n : 0
const maxLyrics = 2 * 1024 * 1024

// Keep a single image index per directory, even for multi-select imports.
async function *candidates(paths) {
  const visited = new Set(), indexes = new Map()
  const index = (dir, entries) => {
    const files = new Map()
    for (const entry of entries) {
      if (entry.isFile() && image.test(entry.name)) files.set(entry.name.toLowerCase(), entry.name)
    }
    indexes.set(dir, files)
    return files
  }
  const list = dir => fs.readdir(dir, {withFileTypes:true}).catch(() => [])
  async function *walk(file, entry) {
    const k = key(file)
    if (visited.has(k)) return
    visited.add(k)
    if (!entry) entry = await fs.lstat(file).catch(() => null)
    if (!entry || entry.isSymbolicLink()) return
    if (entry.isDirectory()) {
      const entries = await list(file)
      index(file, entries)
      entries.sort((a,b) => naturalOrder(a.name, b.name))
      for (const e of entries) {
        if (e.isDirectory() || (e.isFile() && audio.test(e.name))) yield *walk(path.join(file,e.name), e)
      }
    } else if (entry.isFile() && audio.test(file)) {
      const dir = path.dirname(file)
      const images = indexes.get(dir) || index(dir, await list(dir))
      yield {file,images}
    }
  }
  for (const p of paths) if (typeof p === 'string' && p) yield *walk(path.resolve(p))
}

function findCover(dir, base, album, images) {
  for (const name of [base, album, 'cover','folder','front','album','albumart','artwork']) {
    if (!name) continue
    for (const suffix of ['.jpg','.jpeg','.png','.webp']) {
      const match = images.get(name.toLowerCase()+suffix)
      if (match) return path.join(dir, match)
    }
  }
  return ''
}

// Content-addressed filenames let all tracks on the same album share one cover.
async function cachePicture(pictures, cacheDir) {
  if (!cacheDir || !pictures?.length) return ''
  const front = p => /front|^cover$/i.test(p.type || p.name || p.description || '')
  for (const p of [...pictures].sort((a,b) => Number(front(b)) - Number(front(a)))) {
    if (!p.data?.length || p.data.length > 32 * 1024 * 1024) continue
    const bytes = Buffer.from(p.data.buffer, p.data.byteOffset, p.data.byteLength)
    let ext
    if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ext = 'jpg'
    else if (bytes.toString('hex',0,8) === '89504e470d0a1a0a') ext = 'png'
    else if (bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP') ext = 'webp'
    else continue
    const dest = path.join(cacheDir, hash(bytes)+'.'+ext)
    try { await fs.writeFile(dest, bytes, {flag:'wx'}) }
    catch (err) { if (err.code !== 'EEXIST') return '' }
    return dest
  }
  return ''
}

function qualityLabel(name, f) {
  const details = []
  if (f.lossless && positive(f.bitsPerSample)) details.push(f.bitsPerSample+' bit')
  if (!f.lossless && f.bitrate >= 1000 && Number.isFinite(f.bitrate)) details.push(Math.round(f.bitrate/1000)+' kbps')
  if (positive(f.sampleRate)) details.push(f.sampleRate/1000+' kHz')
  return details.length ? name+' · '+details.join(' / ') : name
}

function decodeText(data) {
  const head = data.toString('hex',0,2)
  if (head === 'fffe' || head === 'feff') return new TextDecoder(head === 'feff' ? 'utf-16be' : 'utf-16le').decode(data).trim()
  try { return new TextDecoder('utf-8', {fatal:true}).decode(data).trim() }
  catch { return new TextDecoder('gb18030').decode(data).trim() }
}

// Some WAV INFO tags are decoded as 7-bit ASCII by the metadata reader.
// Read those fields directly, retaining any higher-priority ID3 metadata.
async function waveTags(file, c) {
  const handle = await fs.open(file,'r')
  try {
    const header = Buffer.alloc(12)
    const fields = new Map([['INAM','title'], ['IPRD','album'], ['IART','artist']])
    let position = 12
    for (let i = 0; i < 128; i++) {
      if ((await handle.read(header,0,12,position)).bytesRead < 12) return
      const size = header.readUInt32LE(4)
      if (header.toString('ascii',0,4) === 'LIST' && header.toString('ascii',8,12) === 'INFO' && size > 4 && size <= 1024*1024) {
        const bytes = Buffer.alloc(size-4)
        await handle.read(bytes,0,bytes.length,position+12)
        for (let k = 0; k+8 <= bytes.length;) {
          const field = fields.get(bytes.toString('ascii',k,k+4))
          const n = bytes.readUInt32LE(k+4)
          if (field && n && k+8+n <= bytes.length) {
            const raw = bytes.subarray(k+8,k+8+n)
            if (raw.some(byte => byte >= 128)) c[field] = decodeText(raw).replaceAll('\0','')
          }
          k += 8+n+(n%2)
        }
        return
      }
      position += 8+size+(size%2)
    }
  } finally { await handle.close() }
}

async function oggDuration(file, sampleRate) {
  const handle = await fs.open(file,'r')
  try {
    const {size} = await handle.stat()
    const tail = Buffer.alloc(Math.min(size,65536))
    await handle.read(tail,0,tail.length,size-tail.length)
    const i = tail.lastIndexOf('OggS\0')
    if (i >= 0 && i+27 <= tail.length && (tail[i+5]&4)) return positive(Number(tail.readBigInt64LE(i+6))/sampleRate)
    return 0
  } finally { await handle.close() }
}

async function inspect({file,images}, cacheDir, parseFile) {
  const {name,ext,dir} = path.parse(file)
  const format = ext.slice(1).toUpperCase()
  const {common:c,format:f} = await parseFile(file, {duration:format === 'AAC',mkvUseIndex:true})
  if (!f.sampleRate && !(f.hasAudio && f.codec && f.duration)) return null
  if (format === 'WAV' && f.tagTypes.length === 1 && f.tagTypes[0] === 'exif') await waveTags(file,c).catch(() => {})
  let duration = positive(f.duration)
  if (!duration && f.container === 'Ogg' && f.sampleRate) duration = await oggDuration(file,f.sampleRate).catch(() => 0)
  const nameParts = /^(.+?)\s+[-–—]\s+(.+)$/.exec(name)
  const artist = clean(c.artist) || clean(c.albumartist) || clean(nameParts?.[1]) || '未知歌手'
  const album = clean(c.album) || path.basename(dir) || '未知专辑'
  const albumArtist = clean(c.albumartist) || (c.compilation ? '群星' : clean(c.album) ? artist : '未知歌手')
  const year = Number.parseInt(c.year || c.date || c.originalyear || c.releasedate,10)
  const coverPath = await cachePicture(c.picture,cacheDir) || findCover(dir,name,album,images)
  return {
    id:'f'+hash(key(file)), path:file, title:clean(c.title) || clean(nameParts?.[2]) || name,
    artist, album, albumArtist, year:year > 0 && year <= 9999 ? year : 0,
    genres:[...new Set((Array.isArray(c.genre)?c.genre:[c.genre]).map(clean).map(g=>g.slice(0,64)).filter(Boolean))].slice(0,8),
    no:positive(c.track?.no), duration, quality:qualityLabel(format,f),
    lossless:Boolean(f.lossless), coverPath, format
  }
}

async function scan(paths, cacheDir, onBatch) {
  const {parseFile} = await import('music-metadata')
  if (cacheDir) {
    cacheDir = path.resolve(cacheDir)
    try { await fs.mkdir(cacheDir, {recursive:true}) } catch { cacheDir = '' }
  }
  let batch = [], count = 0, last = Date.now()
  // Bound memory and open files while preserving natural order and backpressure.
  let work = []
  async function drain(final) {
    const records = await Promise.all(work)
    work = []
    for (const track of records) {
      if (!track) continue
      batch.push(track)
      count++
      if (batch.length === 20) await flush()
    }
    if (batch.length && (final || Date.now() - last > 300)) await flush()
  }
  async function flush() {
    await onBatch(batch)
    batch = []
    last = Date.now()
  }
  for await (const item of candidates(typeof paths === 'string' ? [paths] : paths)) {
    work.push(inspect(item,cacheDir,parseFile).catch(() => null))
    if (work.length === 4) await drain(false)
  }
  await drain(true)
  return count
}

async function readLyricFile(file) {
  try {
    const info = await fs.lstat(file)
    if (!info.isFile() || info.size > maxLyrics) return ''
    return decodeText(await fs.readFile(file))
  } catch { return '' }
}

function lyricTag(tag) {
  if (typeof tag === 'string') return tag.trim()
  if (tag?.syncText?.length) {
    return tag.syncText.map(line => {
      const t = line.timestamp
      if (tag.timeStampFormat !== 2 || !Number.isFinite(t)) return line.text
      const mm = String(Math.floor(t/60000)).padStart(2,'0')
      const ss = (t%60000/1000).toFixed(3).padStart(6,'0')
      return '['+mm+':'+ss+']'+line.text
    }).join('\n')
  }
  return typeof tag?.text === 'string' ? tag.text.trim() : ''
}

async function embedded(file) {
  const {parseFile} = await import('music-metadata')
  const {native, common} = await parseFile(file,{skipCovers:true,mkvUseIndex:true})
  // Prefer raw tags: normalized LRC tags can omit offsets and repeated timestamps.
  const options = []
  for (const group of Object.values(native)) {
    for (const {id,value} of group) {
      if (/(?:^|:)(?:©lyr|USLT|SYLT|ULT|SLT|(?:un)?sync(?:ed|hronized)?[ _-]?lyrics?|lyrics?)(?:$|:)/i.test(id)) options.push(lyricTag(value))
    }
  }
  for (const tag of common.lyrics || []) options.push(lyricTag(tag))
  const usable = options.filter(s => s && s.length <= maxLyrics)
  return usable.find(s => /\[\d+[:，,]\d+/.test(s)) || usable[0] || ''
}

async function lyrics(track) {
  const result = {main:'', translation:'', romanization:''}
  if (!track?.path || !audio.test(track.path)) return result
  const {dir,name,base} = path.parse(track.path)
  const entries = await fs.readdir(dir,{withFileTypes:true}).catch(() => [])
  const matches = new Map()
  for (const e of entries) {
    if (e.isFile() && /\.(?:lrc|yrc|txt|tlrc|rlrc)$/i.test(e.name)) matches.set(e.name.toLowerCase(), e.name)
  }
  async function first(suffixes) {
    for (const suffix of suffixes) {
      const filename = matches.get((name+suffix).toLowerCase()) || matches.get((base+suffix).toLowerCase())
      if (filename) {
        const value = await readLyricFile(path.join(dir,filename))
        if (value) return value
      }
    }
    return ''
  }
  ;[result.main,result.translation,result.romanization] = await Promise.all([
    first(['.lrc','.yrc','.txt']),
    first(['.t.lrc','.tr.lrc','.zh.lrc','.zh-cn.lrc','.zh-hans.lrc','.trans.lrc','.translation.lrc','.tlrc','.t.txt','.zh.txt']),
    first(['.romaji.lrc','.roma.lrc','.romanization.lrc','.r.lrc','.ro.lrc','.rlrc','.romaji.txt'])
  ])
  if (!result.main) result.main = await embedded(track.path).catch(() => '')
  return result
}

module.exports = {scan,lyrics,readLyricFile}
