import { build } from 'esbuild'
import { mkdirSync,writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
mkdirSync('dist',{recursive:true})
await build({entryPoints:['src/app.jsx'],outfile:'dist/app.js',bundle:true,minify:true,define:{'process.env.NODE_ENV':'"production"'}})
execFileSync(process.execPath,['node_modules/@tailwindcss/cli/dist/index.mjs','-i','src/style.css','-o','dist/style.css','--minify'],{stdio:'inherit'})
writeFileSync('dist/index.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>公考刷题打卡</title><link rel="stylesheet" href="style.css"><body><div id="root"></div><script src="app.js"></script></body></html>')
