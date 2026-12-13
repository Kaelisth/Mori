import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const windows = process.platform === 'win32'
const python = process.env.PYTHON || (windows ? 'python' : 'python3')

function run(program, ...args) {
  const task = spawnSync(program, args, { stdio: 'inherit' })
  if (task.error) {
    console.error(`无法执行 ${program}。请确认依赖已安装，详见 README。`)
    throw task.error
  }
  if (task.status !== 0) process.exit(task.status || 1)
}

function generate() {
  run(python, '-X', 'utf8', 'merge.py')
  for (const file of readdirSync('app')) {
    if (/\.c?js$/.test(file)) run(process.execPath, '--check', 'app/' + file)
  }
}

function dependencies() {
  if (!existsSync('app/node_modules/music-metadata/package.json')) {
    console.error('请先运行 npm ci 和 npm run setup。')
    process.exit(1)
  }
}

function runtime(platform) {
  run(python, '-X', 'utf8', 'tools/electron.py', platform)
}

function findNSIS() {
  if (process.env.MAKENSIS) return process.env.MAKENSIS
  if (windows) {
    for (const root of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]) {
      if (!root) continue
      const path = resolve(root, 'NSIS', 'makensis.exe')
      if (existsSync(path)) return path
    }
  }
  return 'makensis'
}

switch (process.argv[2]) {
  case 'linux':
    runtime('linux')
    break
  case 'generate':
    generate()
    break
  case 'start': {
    dependencies()
    generate()
    const executable = process.env.MORI_ELECTRON || resolve(windows ? '.cache/windows/electron.exe' : '.cache/linux/electron')
    if (!existsSync(executable)) runtime(windows ? 'windows' : 'linux')
    run(executable, resolve('app'), ...process.argv.slice(3))
    break
  }
  case 'build':
    dependencies()
    generate()
    runtime('windows')
    run(process.execPath, 'runtime.mjs')
    run(process.execPath, 'pack.mjs')
    run(findNSIS(), windows ? '/V3' : '-V3', 'pkg/mori.nsi')
    console.log('已生成 pkg/Mori-1.1.exe')
    break
  default:
    console.error('请使用 npm run generate、npm start、npm run build 或 npm run runtime:linux。')
    process.exit(1)
}
