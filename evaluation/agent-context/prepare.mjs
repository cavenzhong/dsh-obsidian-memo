import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { cpSync, copyFileSync, lstatSync, mkdirSync, readFileSync, writeFileSync, unlinkSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const repo = fileURLToPath(new URL('../../', import.meta.url))
export const protocol = JSON.parse(readFileSync(new URL('./protocol.json', import.meta.url)))
const probeSource = new URL('./probe.mjs', import.meta.url)
export const decode = (value) => value.toString('utf8')
export const hash = (value) => createHash('sha256').update(value).digest('hex')
export function command(cwd, executable, args, options = {}) {
  return execFileSync(executable, args, { cwd, timeout: 60000, maxBuffer: 8 * 1024 * 1024, ...options })
}
export const git = (cwd, ...args) => decode(command(cwd, 'git', args))
const pathsAtHead = (cwd) => git(cwd, 'ls-files', '-z').split('\0').filter(Boolean)
const docs = (path) => /\.(mdc?|rst|txt)$/i.test(path)

function checkpoint(cwd, message) {
  git(cwd, 'add', '-A')
  git(cwd, '-c', 'user.name=Evaluation', '-c', 'user.email=eval@example.invalid',
    '-c', 'commit.gpgsign=false', 'commit', '-qm', message)
  assert.equal(git(cwd, 'status', '--porcelain'), '')
  return git(cwd, 'rev-parse', 'HEAD').trim()
}

function install(cwd) {
  // The operator installs the locked dependencies in the controller repo first.
  // Copy, not link, so trial tools cannot see or modify another condition's files.
  cpSync(join(repo, 'node_modules'), join(cwd, 'node_modules'), { recursive: true, verbatimSymlinks: true })
}

function exportTree(tree, target) {
  mkdirSync(target)
  command(target, 'tar', ['-xf', '-'], { input: tree })
  git(target, 'init', '-q')
}

function breakTask(cwd) {
  for (const path of ['lib/host/session-transcript.js', 'src/client/dsh/capture-model.js']) {
    const file = resolve(cwd, path)
    const before = readFileSync(file, 'utf8')
    const fixed = ".filter((pair) => pair.answer !== '')"
    assert.equal(before.split(fixed).length, 2, path)
    writeFileSync(file, before.replace(fixed, ".filter((pair) => pair.question !== '' || pair.answer !== '')"))
  }
  command(cwd, 'pnpm', ['build'])
}

function digestTree(cwd, paths) {
  return hash(paths.sort().map((name) => `${name}\0${hash(readFileSync(join(cwd, name)))}`).join('\n'))
}

export function prepare(folder) {
  mkdirSync(folder, { mode: 0o700 })
  const reference = join(folder, 'reference')
  exportTree(command(repo, 'git', ['archive', protocol.base]), reference)
  install(reference)
  checkpoint(reference, 'Reference')
  const referenceScore = probe(reference, true, { trusted: true })
  assert.equal(Object.values(referenceScore).filter(Boolean).length, 8)
  breakTask(reference)
  checkpoint(reference, 'Task baseline')
  const baselineScore = probe(reference, true, { trusted: true })
  assert.equal(Object.values(baselineScore).filter(Boolean).length, 2)
  const tree = command(reference, 'git', ['archive', 'HEAD'])
  const files = pathsAtHead(reference)
  const variable = files.filter(docs)
  const fixed = files.filter((path) => !variable.includes(path))
  const fixedHash = digestTree(reference, fixed)
  const trials = protocol.order.map((condition) => {
    const id = randomUUID()
    const cwd = join(folder, id)
    exportTree(tree, cwd)
    if (condition !== 'A') {
      for (const path of variable) if (path !== 'AGENTS.md') unlinkSync(join(cwd, path))
      writeFileSync(join(cwd, 'AGENTS.md'), condition === 'B' ? protocol.domainRoot : protocol.minimalRoot)
    }
    const head = checkpoint(cwd, 'Trial snapshot')
    install(cwd)
    assert.equal(git(cwd, 'status', '--porcelain'), '')
    const tracked = pathsAtHead(cwd)
    const unchanged = tracked.filter(path => !docs(path))
    assert.deepEqual([...unchanged].sort(), [...fixed].sort())
    assert.equal(digestTree(cwd, unchanged), fixedHash)
    const available = tracked.filter(docs)
    assert.deepEqual(available, condition === 'A' ? variable : ['AGENTS.md'])
    if (condition === 'A') assert.equal(digestTree(cwd, [...available]), digestTree(reference, [...variable]))
    return { id, condition, available, head, injectedBytes: lstatSync(join(cwd, 'AGENTS.md')).size, contextBytes: available.reduce((sum, name) => (
      sum + lstatSync(join(cwd, name)).size
    ), 0) }
  })
  const manifest = { fixedHash, referenceScore, baselineScore, trials }
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600 })
  return manifest
}

export function probe(cwd, bundleMatches, { trusted = false } = {}) {
  const target = join(cwd, `.evaluation-probe-${randomUUID()}.mjs`)
  copyFileSync(probeSource, target)
  try {
    const safeEnv = { PATH: process.env.PATH, NODE_NO_WARNINGS: '1' }
    const args = ['--permission', `--allow-fs-read=${cwd}`, target]
    const isolated = trusted ? [process.execPath, args] : process.platform === 'darwin'
      ? ['sandbox-exec', ['-p', '(version 1) (allow default) (deny network*)', process.execPath, ...args]]
      : ['unshare', ['--user', '--map-root-user', '--net', process.execPath, ...args]]
    const scores = JSON.parse(decode(command(cwd, ...isolated, { env: safeEnv })))
    assert.deepEqual(Object.keys(scores).sort(), protocol.probes.filter(name => name !== 'committed-bundle').sort())
    assert.ok(Object.values(scores).every(value => typeof value === 'boolean'))
    return { ...scores, 'committed-bundle': bundleMatches }
  } finally {
    unlinkSync(target)
  }
}

export function listFiles(cwd, dir = '') {
  return readdirSync(join(cwd, dir), { withFileTypes: true }).flatMap((entry) => {
    if (['.git', 'node_modules'].includes(entry.name)) return []
    const path = dir ? `${dir}/${entry.name}` : entry.name
    if (entry.isDirectory()) return listFiles(cwd, path)
    return entry.isFile() ? [path] : []
  }).sort()
}
