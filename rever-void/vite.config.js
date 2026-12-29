import { defineConfig } from 'vite'
import { EDITIONS, WINDOWS } from './src/data.js'

// The ledger and archive index are written into the HTML at build time, so they need no client script.
const row = ([head, ...cells]) => `<tr><th scope="row">${head}</th>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`
const index = [...EDITIONS.map(e => [e.name, e.href]), ['The workshop', '#lab'], ['Noise tapes', '#sound'], ['Dispatch', '#dispatch']]
const ledger = {
  name: 'ledger',
  transformIndexHtml: html => html
    .replace('<!--editions-->', EDITIONS.map(e => row([e.short, e.copies])).join(''))
    .replace('<!--windows-->', WINDOWS.map(row).join(''))
    .replace('<!--index-->', index.map(([t, h]) => `<li><a href="${h}">${t}</a></li>`).join(''))
}

// Relative base so the build works from any folder or host.
export default defineConfig({
  base: './',
  plugins: [ledger],
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  worker: { format: 'es' }
})
