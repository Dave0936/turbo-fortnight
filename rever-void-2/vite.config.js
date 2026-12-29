import { defineConfig } from 'vite'
import { EDITIONS, WINDOWS, INDEX, PHOTOS } from './src/data.js'

const row = ([head, ...cells]) => `<tr><th scope="row">${head}</th>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`

// <pic name="hoodie" sizes="75vh"/> becomes a <picture> with the supplied file, its WebP versions, size and alt text.
// Add "deco" when the same photo already has alt text elsewhere on the page.
const pic = attrs => {
  const a = k => attrs.match(new RegExp(`${k}="([^"]*)"`))?.[1]
  const [file, w, h, alt] = PHOTOS[a('name')], src = `/images/${file}`, eager = /\beager\b/.test(attrs)
  return `<picture><source type="image/webp" srcset="${src}-640.webp 640w, ${src}.webp ${w}w" sizes="${a('sizes')}">` +
    `<img src="${src}.jpg" width="${w}" height="${h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" alt="${/\bdeco\b/.test(attrs) ? '' : alt}"></picture>`
}

const press = {
  name: 'press',
  transformIndexHtml: {
    order: 'pre',
    handler: html => html
      .replace(/<pic ([^>]*)\/>/g, (_, a) => pic(a))
      .replace('<!--editions-->', EDITIONS.map(e => row([e.short, e.copies])).join(''))
      .replace('<!--windows-->', WINDOWS.map(row).join(''))
      .replace('<!--index-->', INDEX.map(([t, h]) => `<li><a href="${h}">${t}</a></li>`).join(''))
      .replace('<!--items-->', EDITIONS.map(e => `<label><input type="checkbox" form="order-form" name="item" value="${e.id}" id="item-${e.id}"><span>${e.short}</span></label>`).join(''))
  }
}

// Relative base so the build works from any folder or host.
export default defineConfig({
  base: './',
  plugins: [press],
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  worker: { format: 'es' }
})
