import { build, context } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { clientBundleOptions } from './client-bundle-options.mjs'

const target = new URL('../lib/client.js', import.meta.url)
const options = {
  ...clientBundleOptions,
  entryPoints: ['src/client/index.js'],
  outfile: fileURLToPath(target),
}

if (process.argv.includes('--watch')) {
  const watcher = await context(options)
  await watcher.watch()
  console.info('Watching src/client/ → lib/client.js')
} else {
  const result = await build({ ...options, write: false })
  const output = result.outputFiles[0].text
  if (process.argv.includes('--check')) {
    const current = await readFile(target, 'utf8').catch(() => '')
    if (current !== output) {
      console.error('lib/client.js is out of date. Run pnpm build and include the generated file.')
      process.exitCode = 1
    }
  } else {
    await writeFile(target, output)
    console.info('Built lib/client.js from src/client/')
  }
}
