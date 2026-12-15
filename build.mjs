import { build } from 'esbuild'
import { zipSync } from 'fflate'
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'

mkdirSync('dist', {recursive: true})
copyFileSync('manifest.json', 'dist/manifest.json')
await build({
  entryPoints: ['src/app.ts'],
  outfile: 'dist/content.js',
  bundle: true,
  target: 'chrome116',
  loader: {'.css': 'text', '.html': 'text'},
})
const files = Object.fromEntries(['manifest.json','content.js'].map(f => [f,readFileSync('dist/'+f)]))
writeFileSync('RepoFlick.zip', zipSync(files, {mtime:new Date(2026,0,1)}))
