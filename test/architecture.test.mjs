import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('..', import.meta.url))
const clientRoot = resolve(root, 'src/client')
const sharedRoot = resolve(root, 'src/shared')
const libRoot = resolve(root, 'lib')
const bundle = resolve(libRoot, 'client.js')
const paths = (await Promise.all([clientRoot, sharedRoot, libRoot].map(async (directory) => (
  (await readdir(directory, { recursive: true }))
    .filter((path) => path.endsWith('.js'))
    .map((path) => resolve(directory, path))
)))).flat().filter((path) => path !== bundle)
const sources = new Map(await Promise.all(paths.map(async (path) => [path, await readFile(path, 'utf8')])))
const label = (path) => relative(root, path)
const inClient = (path) => path.startsWith(clientRoot + sep)
const inShared = (path) => path.startsWith(sharedRoot + sep)
const inHost = (path) => path.startsWith(resolve(libRoot, 'host') + sep)

test('架构：手写生产模块不超过 500 行，生成文件单独管理', () => {
  const oversized = [...sources].filter(([, source]) => source.trimEnd().split('\n').length > 500)
  assert.deepEqual(oversized.map(([path]) => label(path)), [], '按职责拆分超限文件')
})

async function importGraph(files) {
  const graph = new Map(files.map((path) => [path, []]))
  // esbuild's parser also catches indented/re-exported and literal dynamic imports.
  await build({
    absWorkingDir: root, entryPoints: files, write: false, outdir: 'unused',
    bundle: true, format: 'esm', logLevel: 'silent',
    plugins: [{ name: 'collect-imports', setup({ onResolve }) {
      onResolve({ filter: /.*/ }, ({ importer, kind, path }) => {
        if (kind === 'entry-point') return
        graph.get(importer).push(path)
        return { path, external: true }
      })
    } }],
  })
  return graph
}

const testEntry = resolve(clientRoot, 'testing.js')
const clientEntry = resolve(clientRoot, 'index.js')
const hostEntry = resolve(libRoot, 'index.js')

test('架构：生产模块引用只走显式依赖，跨运行环境只能经过共享层', async () => {
  const graph = await importGraph(paths)
  for (const [path, imports] of graph) {
    const dependencies = []
    for (const specifier of imports) {
      if (!specifier.startsWith('.')) {
        assert.ok(!inShared(path), `${label(path)} 的共享规则不能依赖 ${specifier}`)
        if (inClient(path)) assert.ok(['react', 'react-dom'].includes(specifier), `${label(path)}: ${specifier}`)
        else assert.ok(specifier.startsWith('node:'), `${label(path)}: ${specifier}`)
        continue
      }
      const dependency = resolve(dirname(path), specifier)
      assert.ok(sources.has(dependency), `${label(path)} 引用了不存在的生产模块 ${specifier}`)
      if (inShared(path)) assert.ok(inShared(dependency), `${label(path)} 只能依赖共享规则`)
      else if (!inShared(dependency)) assert.equal(inClient(path), inClient(dependency), `${label(path)} 跨越了运行环境边界`)
      if (inClient(path) && path !== clientEntry) {
        assert.notEqual(dependency, testEntry, `${label(path)} 不应依赖客户端测试入口`)
      }
      if (!inClient(path) && !inHost(path) && path !== hostEntry) {
        assert.ok(!inHost(dependency) && dependency !== hostEntry, `${label(path)} 反向依赖组合层`)
      }
      dependencies.push(dependency)
    }
    graph.set(path, dependencies)
  }
  const visiting = new Set(), visited = new Set()
  function visit(path, chain = []) {
    assert.ok(!visiting.has(path), `循环依赖：${[...chain, path].map(label).join(' → ')}`)
    if (visited.has(path)) return
    visiting.add(path)
    for (const dependency of graph.get(path)) visit(dependency, [...chain, path])
    visiting.delete(path)
    visited.add(path)
  }
  for (const path of graph.keys()) visit(path)
})

test('架构：共享规则不引用文件系统、Node 或浏览器的可变全局状态', () => {
  for (const [path, source] of sources) {
    if (inShared(path)) assert.doesNotMatch(source, /\b(?:globalThis|window|document|process|Buffer|localStorage)\s*[.(\[]/, label(path))
  }
})

test('打包：插件无额外运行时依赖，浏览器导出指向生成文件', async () => {
  const manifest = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.deepEqual(Object.keys(manifest[field] ?? {}), [], `不能引入运行时包：${field}`)
  }
  assert.equal(manifest.exports['./client'], './lib/client.js')
  assert.ok(manifest.files.includes('lib'), '生成文件必须随插件发布')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.ok(manifest.files.includes('cordis.patch.yml'), '宿主补丁必须随插件发布')
})
