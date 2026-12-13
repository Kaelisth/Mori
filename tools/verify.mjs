// Verify the portable wrapper against the working build, then check every ASAR entry.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { extractFile, listPackage } from '@electron/asar'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const exe = resolve(process.argv[2] || 'pkg/Mori-1.1.exe')
const sha256 = async file => {
  const hash = createHash('sha256')
  for await (const block of fs.createReadStream(file)) hash.update(block)
  return hash.digest('hex')
}
function files(root) {
  return fs.readdirSync(root, {recursive: true})
    .filter(f => fs.statSync(join(root, f)).isFile()).sort()
}
function find7zip() {
  const candidates = [process.env.SEVEN_ZIP, '7zz', '7z']
  if (process.platform === 'win32' && process.env.ProgramFiles) {
    candidates.push(join(process.env.ProgramFiles, '7-Zip', '7z.exe'))
  }
  for (const bin of candidates.filter(Boolean)) {
    try { execFileSync(bin, ['i'], {stdio: 'ignore'}); return bin }
    catch { /* Try the next installed executable. */ }
  }
  throw new Error('找不到 7-Zip。请安装 7z / 7zz，或设置 SEVEN_ZIP 指向它的完整路径。')
}

const seven = find7zip()
const check = fs.mkdtempSync(join(tmpdir(), 'mori-verify-'))
try {
  execFileSync(seven, ['t', exe], {stdio:'inherit'})
  execFileSync(seven, ['x', exe, '-o' + check, '-y'], {stdio:'inherit'})
  const unpacked = join(check, '$PLUGINSDIR', 'Mori')
  const expected = files('pkg/Mori')
  assert.deepEqual(files(unpacked), expected, '外层文件清单发生变化')
  for (const file of expected) {
    assert.equal(await sha256(join(unpacked, file)), await sha256(join('pkg/Mori', file)), file)
  }
  const asar = join(unpacked, 'resources', 'app.asar')
  const entries = new Set(listPackage(asar).map(x => x.replaceAll('\\', '/').replace(/^\/+/, '')))
  const source = files('app')
  for (const file of source) {
    const entry = file.split(sep).join('/')
    assert(entries.has(entry), '打包时遗漏 ' + file)
    assert(fs.readFileSync(join('app', file)).equals(extractFile(asar, entry)), '内容有变化 ' + file)
  }
  const audio = files(asar + '.unpacked').filter(x => /\.(ogg|flac)$/.test(x))
  assert.equal(audio.length, 12)
  console.log(`已验证 ${expected.length} 个运行时文件、${source.length} 个应用文件和 ${audio.length} 首示例音乐。`)
  console.log('ASAR SHA-256:', await sha256(asar))
  console.log('EXE  SHA-256:', await sha256(exe))
} finally {
  fs.rmSync(check, {recursive: true, force: true})
}
