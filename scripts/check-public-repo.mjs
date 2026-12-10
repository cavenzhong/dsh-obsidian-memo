import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync } from 'node:fs'

const publicFiles = new Set([
  '.gitignore', '.pnpmfile.cjs', '.githooks/pre-push', 'LICENSE', 'README.md', 'README.en.md',
  'package.json', 'pnpm-lock.yaml', 'cordis.patch.yml', 'icon.svg',
  '.github/workflows/release.yml', '.github/workflows/verify.yml',
  '.github/ISSUE_TEMPLATE/bug_report.yml', '.github/ISSUE_TEMPLATE/feature_request.yml',
  '.github/ISSUE_TEMPLATE/config.yml',
  'scripts/build-client.mjs', 'scripts/client-bundle-options.mjs',
  'scripts/check-release-package.mjs', 'scripts/check-public-repo.mjs', 'test/public-smoke.test.mjs',
])

function isPublic(path) {
  if (publicFiles.has(path)) return true
  if (/(?:^|\/)(?:tests?|testing|fixtures?|benchmarks?)(?:\/|\.js$)/.test(path)) return false
  return /^(?:lib|src\/(?:client|shared))\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.js$/.test(path)
    || /^locale\/(?:en|zh)\.json$/.test(path)
    || /^docs\/assets\/(?:en\/)?(?:ai-comments|capture|cover|dsh-connection|harness-capture-entries|harness-drag-send|reader|workspace-move|workspace-picker|workspace-split)\.png$/.test(path)
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
const records = (output) => output.split('\0').filter(Boolean)
const entries = (output) => records(output).map((record) => {
  const end = record.indexOf('\t')
  const [mode, second, third] = record.slice(0, end).split(' ')
  return { mode, id: second === 'blob' ? third : second, path: record.slice(end + 1) }
})
const contentRules = [
  ['home directory path', /(?:\/(?:Users|home)\/[^\s/'"`]+\/(?:Documents|Desktop|Downloads|Library|\.config)\b|\b[A-Z]:\\Users\\[^\s\\]+\\)/i],
  ['absolute local development path', /(?:\/(?:Users|home)\/[^\s/'"`]+\/[^\s'"`]*个人项目|\/private\/var\/folders\/[^\s'"`]+)/i],
  ['personal email', /\b[A-Z0-9._%+-]+@(?:gmail\.com|outlook\.com|hotmail\.com|icloud\.com|qq\.com|163\.com)\b/i],
  ['private key', /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY(?: BLOCK)?-----/],
  ['credential-shaped token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[\w]{35,}|npm_[A-Za-z0-9]{30,}|sk-(?:proj-|ant-api\d+-)?[A-Za-z0-9_-]{28,}|AKIA[A-Z0-9]{16})\b/],
]

function checkText(text, label) {
  for (const [reason, pattern] of contentRules) {
    if (pattern.test(text)) throw new Error(`${label}: ${reason} (value not printed)`)
  }
}

const checkedBlobs = new Set()
function checkTree(files, label) {
  const blocked = files.filter(({ mode, path }) => !['100644', '100755'].includes(mode) || !isPublic(path))
  if (blocked.length) {
    const sample = blocked.slice(0, 12).map(({ path }) => `  ${JSON.stringify(path)}`).join('\n')
    throw new Error(`${label}: ${blocked.length} path(s) outside the public allowlist:\n${sample}`)
  }
  for (const { id, path } of files) {
    if (path.endsWith('.png') || checkedBlobs.has(id)) continue
    checkText(git('cat-file', 'blob', id), `${label}:${path}`)
    checkedBlobs.add(id)
  }
}

function checkCommit(commit, { checkMessage = false } = {}) {
  const label = git('rev-parse', '--short', commit).trim()
  checkTree(entries(git('ls-tree', '-rz', commit)), label)
  if (checkMessage) checkText(git('show', '-s', '--format=%B', commit), `${label}:commit message`)
}

function targetsPublicRepo(remote, url) {
  if (remote === 'origin') return true
  try {
    const target = new URL(url.replace(/^git@github\.com:/i, 'ssh://git@github.com/'))
    return target.hostname === 'github.com'
      && /^\/cavenzhong\/dsh-obsidian-memo(?:\.git)?\/?$/i.test(target.pathname)
  } catch { return false }
}

function checkPush(remote, url) {
  if (!targetsPublicRepo(remote, url)) return
  const commits = new Set()
  for (const line of readFileSync(0, 'utf8').trim().split('\n').filter(Boolean)) {
    const [, local, ref, current] = line.split(' ')
    if (/^0+$/.test(local)) continue // Ref deletion exposes no commits.
    if (!ref?.startsWith('refs/heads/')) throw new Error(`Push public branches only; create release tags with the release workflow: ${ref}`)
    if (![local, current].every((id) => /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(id ?? ''))) throw new Error('Invalid pre-push ref data')
    const known = /^0+$/.test(current) ? [] : [current]
    for (const commit of git('rev-list', '--reverse', local, '--not', ...known, '--remotes=origin').trim().split('\n').filter(Boolean)) {
      commits.add(commit)
    }
  }
  for (const commit of commits) checkCommit(commit, { checkMessage: true })
  console.log(`Public push checked (${commits.size} new commit(s))`)
}

try {
  const [mode, ...args] = process.argv.slice(2)
  if (mode === '--list' && args.length === 0) {
    for (const path of new Set(records(git('ls-files', '-zco', '--exclude-standard')))) {
      if (isPublic(path) && lstatSync(path, { throwIfNoEntry: false })?.isFile()) console.log(path)
    }
  } else if (mode === '--index' && args.length === 0) {
    checkTree(entries(git('ls-files', '-sz')), 'staged tree')
    console.log('Public staged tree checked')
  } else if (mode === '--commit' && args.length === 0) {
    checkCommit('HEAD')
    console.log('Public commit tree checked')
  } else if (mode === '--push' && args.length === 2) {
    checkPush(...args)
  } else {
    throw new Error('Usage: node scripts/check-public-repo.mjs --list | --index | --commit | --push <remote> <url>')
  }
} catch (error) {
  console.error(`Public repository check failed: ${error.message}`)
  process.exitCode = 1
}
