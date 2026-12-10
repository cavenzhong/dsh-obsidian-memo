import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const [archive, ...rest] = process.argv.slice(2)
if (!archive || rest.length) throw new Error('Usage: node scripts/check-release-package.mjs <package.tgz>')

const tarball = resolve(archive)
const tar = (...args) => execFileSync('tar', args, { encoding: 'utf8' })
const entries = tar('-tzf', tarball).trimEnd().split('\n')
const files = new Set(entries)
const required = [
  'package.json', 'LICENSE', 'README.md', 'icon.svg', 'cordis.patch.yml',
  'lib/index.js', 'lib/client.js', 'locale/en.json', 'locale/zh.json',
]
const rootFiles = new Set(['package.json', 'LICENSE', 'README.md', 'README.en.md', 'icon.svg', 'cordis.patch.yml'])
const runtimeFile = /^(?:(?:lib\/(?:host\/)?|src\/shared\/)[a-z][a-z0-9-]*\.js|locale\/[a-zA-Z][a-zA-Z0-9-]*\.json)$/

if (files.size !== entries.length) throw new Error('Duplicate paths in package')
for (const entry of files) {
  const path = entry.slice('package/'.length)
  if (!entry.startsWith('package/') || (!rootFiles.has(path) && !runtimeFile.test(path))) {
    throw new Error(`Unexpected file in runtime package: ${entry}`)
  }
}
for (const path of required) {
  if (!files.has(`package/${path}`)) throw new Error(`Missing required runtime file: ${path}`)
}

const readArtifact = (path) => tar('-xOzf', tarball, `package/${path}`)
const manifest = JSON.parse(readArtifact('package.json'))
if ('scripts' in manifest || 'devDependencies' in manifest) {
  throw new Error('Published manifest must not contain developer scripts or dependencies')
}
if (/\b__test\b/.test(readArtifact('lib/client.js'))) {
  throw new Error('Published client bundle contains the test API')
}

console.log(`Verified runtime-only package (${files.size} files)`)
