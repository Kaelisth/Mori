'use strict'
const { spawnSync } = require('node:child_process')
const { existsSync } = require('node:fs')
const path = require('node:path')

process.chdir(path.resolve(__dirname,'..'))
const args = new Set(process.argv.slice(2))
if (process.platform !== 'linux' || [...args].some(arg => !['--source','--full'].includes(arg))) {
  console.error('Linux 用法为 node tests/run.cjs [--source] [--full]')
  process.exit(2)
}
if (!process.env.TEST_DISPLAY && !process.env.DISPLAY) {
  console.error('需要独立的 X11 显示器。示例命令见 tests/README.md。')
  process.exit(2)
}
const target = args.has('--source') ? 'app' : 'pkg/Mori/resources/app.asar'
if (!existsSync(target)) {
  console.error('未找到要测试的应用。请先构建或添加 --source 测试源码。')
  process.exit(2)
}

// Use a separate Electron process and profile for each suite. Never reuse a
// running player's profile when exercising imports or removing sample music.
const suites = [
  ['library',target],
  ['regression',target],
  ['personal-test',target],
  ['motion-tests','motion',target]
]
if (args.has('--full')) suites.push(
  ['gestures','gestures',target],
  ['behavior',target],
  ['listening-test',target],
  ['chart-check',target],
  ['large','10000',target]
)

for (const [suite,...params] of suites) {
  console.log('\n▶ '+suite+' · '+target)
  const result = spawnSync(process.execPath,['tests/'+suite+'.cjs',...params],{stdio:'inherit'})
  if (result.error) throw result.error
  if (result.status !== 0) {
    console.error('✗ '+suite+' 未通过')
    process.exit(result.status || 1)
  }
}
console.log('\n✓ 通过 '+suites.length+' 组界面测试')
