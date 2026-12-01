import assert from 'node:assert/strict'
import {before, after} from 'node:test'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {build} from 'esbuild'
import {componentTest as test, componentEngines} from './component-tier.mjs'

// The label on a colored fill must reach WCAG 2 AA (4.5:1) against the fill it
// sits on, for any seed, in both modes. Antithesis sets its own fills and
// labels, so it is out of scope; Antune keeps Anta's derivation.

const requireSite = createRequire(new URL('../site/package.json', import.meta.url))
const {chromium, firefox, webkit} = requireSite('playwright')
const engines = componentEngines([chromium, firefox, webkit])
const browsers = new Map(), assets = new Map()
let server, origin

const SEEDS = [
  '#c37416', '#fde047', '#c4b5fd', '#0f766e', '#5f4bc3', '#1e2a5a',
  '#3f9f4f', // mid green
  '#b8409a', // mid magenta
  '#ffffff', '#000000', '#00ff00', '#2a7e43', '#c9302c', '#1f6eb2', '#7fffd4', '#ff00ff',
]
const TONES = ['brand', 'info', 'success', 'warning', 'critical']

const samples = (attrs, cls = '') => `
  <a-button priority="primary" ${attrs} class="${cls}"><a-button-label>Label</a-button-label></a-button>
  <a-tag priority="primary" ${attrs} class="${cls}"><a-tag-value>Label</a-tag-value></a-tag>`

before(async () => {
  const result = await build({
    stdin: {contents: "import './src/tokens.css'; import './src/elements/a-button'; import './src/elements/a-tag'", resolveDir: process.cwd()},
    bundle: true, write: false, outfile: 'anta.js', format: 'esm', target: 'es2022',
    alias: {'@antadesign/anta/jsx-runtime': resolve('src/jsx-runtime.ts'), react: requireSite.resolve('preact/compat')},
  })
  for (const file of result.outputFiles) assets.set(`/anta.${file.path.endsWith('.css') ? 'css' : 'js'}`, file.text)
  for (const theme of ['antune']) assets.set(`/${theme}.css`, await readFile(resolve(`src/theme-${theme}.css`), 'utf8'))
  // Seeds reach the fill through a seed variable and through a custom tone.
  assets.set('/fixture.css', [
    'a-button, a-tag { transition: none !important; }',
    ...SEEDS.map((seed, i) => `.seed-${i} { --anta-seed-brand: ${seed}; } .custom-${i} { --button-tone-source: ${seed}; --tag-tone-source: ${seed}; }`),
  ].join('\n'))
  const body = ['light', 'dark'].map(mode => `<section class="${mode}" data-mode="${mode}">
    ${TONES.map(tone => `<div data-case="tone ${tone}">${samples(`tone="${tone}"`)}</div>`).join('')}
    ${SEEDS.map((seed, i) => `<div data-case="seed ${seed}" class="seed-${i}">${samples('tone="brand"')}</div>
      <div data-case="custom ${seed}">${samples('tone="custom"', `custom-${i}`)}</div>`).join('')}
  </section>`).join('')
  server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost'), theme = url.searchParams.get('theme') ?? 'none'
    res.setHeader('Content-Type', url.pathname.endsWith('.js') ? 'text/javascript' : url.pathname.endsWith('.css') ? 'text/css' : 'text/html')
    res.end(assets.get(url.pathname) ?? `<!doctype html><link rel="stylesheet" href="/anta.css">${theme === 'none' ? '' : `<link rel="stylesheet" href="/${theme}.css">`}<link rel="stylesheet" href="/fixture.css"><script type="module" src="/anta.js"></script>${body}`)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${server.address().port}`
  for (const engine of engines) browsers.set(engine, await engine.launch({headless: true, ...(engine === chromium && process.env.CAPTURE_TEST_BROWSER_CHANNEL ? {channel: process.env.CAPTURE_TEST_BROWSER_CHANNEL} : {})}))
})
after(async () => {
  await Promise.all([...browsers.values()].map(browser => browser.close()))
  if (server) await new Promise(resolve => server.close(resolve))
})

/** Resolves every sample's label and fill to linear sRGB in the page, clamped
 *  to the displayable range, and returns the WCAG 2 ratio between them. */
const measure = page => page.evaluate(() => {
  const probe = document.body.appendChild(document.createElement('i'))
  const linear = color => {
    probe.style.color = `color(from ${color} srgb-linear r g b / alpha)`
    const match = getComputedStyle(probe).color.match(/^color\(srgb-linear ([^ ]+) ([^ ]+) ([^ /)]+)(?: \/ ([^)]+))?\)$/)
    if (!match) throw new Error(`Unparsed color: ${color} → ${getComputedStyle(probe).color}`)
    const [r, g, b, alpha = 1] = match.slice(1).filter(value => value != null).map(Number)
    return {y: 0.2126 * Math.min(1, Math.max(0, r)) + 0.7152 * Math.min(1, Math.max(0, g)) + 0.0722 * Math.min(1, Math.max(0, b)), alpha}
  }
  const results = []
  for (const element of document.querySelectorAll('a-button, a-tag')) {
    const css = getComputedStyle(element)
    const label = linear(css.color), fill = linear(css.backgroundColor)
    const [hi, lo] = [label.y, fill.y].sort((a, b) => b - a)
    results.push({
      name: `${element.closest('[data-mode]').dataset.mode} ${element.localName} ${element.closest('[data-case]').dataset.case}`,
      ratio: (hi + 0.05) / (lo + 0.05), opaque: label.alpha === 1 && fill.alpha === 1,
    })
  }
  probe.remove()
  return results
})

for (const engine of engines) {
  test.fast(`${engine.name()}: labels on colored Button and Tag fills reach 4.5:1 for any seed`, async () => {
    const page = await browsers.get(engine).newPage()
    try {
      for (const theme of ['none', 'antune']) {
        await page.goto(`${origin}/?theme=${theme}`)
        await page.waitForFunction(() => customElements.get('a-button'))
        const results = await measure(page)
        assert.equal(results.length, 2 * 2 * (TONES.length + 2 * SEEDS.length))
        for (const {name, ratio, opaque} of results) {
          assert.ok(opaque, `${theme} ${name}: label and fill are opaque`)
          assert.ok(ratio >= 4.5, `${theme} ${name}: ${ratio.toFixed(2)}:1`)
        }
      }
    } finally {await page.close()}
  })
}
