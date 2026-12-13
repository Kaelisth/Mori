// Keep integer milliseconds until the final conversion to the media clock.
function stamp(value) {
  value = value.trim().replaceAll('：', ':').replaceAll('，', ',').replaceAll('．', '.')
  const wordLine = /^(\d{1,10})\s*,\s*\d{1,10}$/.exec(value) // YRC / KRC
  if (wordLine) return Number(wordLine[1])
  // Older LRC writers use mm:ss:cc, so only read hours if a fraction follows.
  const hour = /^(\d{1,3}):(\d{1,2}):(\d{1,2})[.,](\d{1,6})$/.exec(value)
  const parts = hour || /^(\d{1,5}):(\d{1,2})(?:[.,:](\d{1,6}))?$/.exec(value)
  if (!parts) return null
  const [, minutes, seconds, fraction = ''] = hour ? parts.slice(1) : parts
  if (+seconds >= 60 || (hour && +minutes >= 60)) return null
  return ((hour ? +parts[1] * 3600 : 0) + (+minutes * 60) + +seconds) * 1000 +
    Number(fraction.slice(0, 3).padEnd(3, '0'))
}

function cleanLine(value) {
  return value
    .replace(/<(?:\d+:)?\d+:\d{1,2}(?:[.:,]\d{1,6})?>/g, '') // enhanced LRC
    .replace(/\(\d+,\d+,\d+\)|<\d+,\d+,\d+>/g, '') // per-word timing
    .replace(/\[\d+:\d{1,2}(?:[.:,]\d{1,6})?\]/g, '')
    .trim()
}

function addLine(lines, value) {
  if (value && lines.length < 3 && !lines.includes(value)) lines.push(value)
}

/**
 * Parse a decoded LRC, YRC, KRC text or an unsynchronized lyric.
 * Equal stamps and translated continuations share one row. Positive LRC
 * offsets advance lyrics. Plain text always has time === null.
 */
export function parseLyrics(text) {
  if (typeof text !== 'string' || !text.trim()) return []
  const plain = [], timed = []
  let previous, offset = 0
  // Some editors prefix an entire plain lyric with a single [00:00].
  // Keep its remaining verses in case there is never a second time mark.
  const initialBlock = []
  const source = text.replace(/[\u0000\uFEFF\u200B]/g, '').replace(/\\n/g, '\n')
  for (let raw of source.split(/\r\n?|\n|\u2028/)) {
    raw = raw.trim()
    if (!raw || /^\{\s*"(?:t|c)"\s*:.*\}$/.test(raw)) continue // YRC credits
    const stamps = []
    let index = 0
    const tag = /[\[［]([^\]］]*)[\]］]\s*/y
    for (;;) {
      tag.lastIndex = index
      const m = tag.exec(raw)
      if (!m) break
      const label = m[1].trim()
      const time = stamp(label)
      const shift = /^offset\s*[:：]\s*([+-]?\d{1,10})\s*(?:ms)?$/i.exec(label)
      if (time !== null) stamps.push(time)
      else if (shift) offset = Number(shift[1])
      else if (!/^[a-z][\w-]*\s*[:：]/i.test(label)) break
      index = tag.lastIndex
    }
    const value = cleanLine(raw.slice(index))
    if (stamps.length) {
      previous = []
      addLine(previous, value)
      for (const ms of stamps) timed.push({ ms, lines: previous, order: timed.length })
      if (timed.length === 1 && value) initialBlock.push({time:null, lines:[value]})
    } else if (value) {
      if (!previous) plain.push({ time: null, lines: [value] })
      else {
        if (timed.length === 1) initialBlock.push({time:null, lines:[value]})
        if (!/^\[[^\]]+\]$/.test(value)) addLine(previous, value)
      }
    }
  }
  if (!timed.length) return plain
  if (timed.length === 1 && initialBlock.length > 3) return plain.concat(initialBlock)
  timed.sort((a, b) => a.ms - b.ms)
  const result = []
  for (let i = 0; i < timed.length;) {
    // Translations may have been rounded to the nearest tenth of a second.
    // Preserve the source order even when the translation's stamp is earlier.
    const start = i
    while (i < timed.length && timed[i].ms - timed[start].ms <= 80) i++
    const group = timed.slice(start, i).sort((a, b) => a.order - b.order)
    const lines = []
    for (const entry of group) for (const line of entry.lines) addLine(lines, line)
    if (lines.length) result.push({time: Math.max(0, timed[start].ms - offset) / 1000, lines})
  }
  return result.length ? result : plain
}

// Match each sidecar row to its closest original. Missing translated verses
// leave gaps instead of shifting all following translations by one row.
function align(main, extra) {
  if (!main.length || !extra.length) return []
  if (main[0].time === null || extra[0].time === null) return extra
  const pairs = []
  let j = 0
  for (const row of extra) {
    const distance = i => Math.abs(main[i].time - row.time)
    while (j + 1 < main.length && distance(j + 1) < distance(j)) j++
    const error = distance(j)
    if (error <= 0.4 && (!pairs[j] || error < Math.abs(main[j].time - pairs[j].time))) {
      pairs[j] = row
    }
  }
  return pairs
}

/** Arguments are in original, translation, romanization order. */
export function combineLyrics(...texts) {
  const parts = texts.map(parseLyrics)
  const main = parts.find(rows => rows.length)
  if (!main) return []
  const [translation, romanization] = [1, 2].map(k => {
    const rows = parts[k]
    return rows && rows !== main ? align(main, rows) : []
  })
  const alignedClock = main[0].time === null && [translation,romanization].find(
    rows => rows.length === main.length && rows[0].time !== null)
  return main.map(({time, lines}, i) => {
    if (alignedClock) time = alignedClock[i].time
    const t = translation[i]?.lines[0], r = romanization[i]?.lines[0]
    if (t && t !== lines[0]) lines[1] = t
    if (r && r !== lines[0] && r !== lines[1]) {
      if (!lines[1]) lines[1] = ''
      lines[2] = r
    }
    if (lines[2] && lines[1] === lines[2]) lines.pop()
    return {time, lines}
  })
}
