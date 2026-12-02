/**
 * Renders a website in headless Chrome and reads the styles the theme
 * configurator can turn into suggestions. Development only: the deployed docs
 * are static and have no server to run this (see site/AGENTS.md).
 *
 * The browser reads computed styles from real elements, which finds colors
 * that utility classes and bundled CSS hide from a plain HTML fetch.
 */
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

const NAV_TIMEOUT = 20_000

/** Private, loopback and link-local addresses: the dev server must not proxy into the local network. */
function isPrivateAddress(address) {
  if (isIP(address) === 4) {
    const [a, b] = address.split('.').map(Number)
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)
  }
  const v6 = address.toLowerCase()
  return v6 === '::1' || v6 === '::' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80') || v6.startsWith('::ffff:127.') || v6.startsWith('::ffff:10.') || v6.startsWith('::ffff:192.168.')
}

/** A public http(s) URL, or an error message. */
export async function checkUrl(raw) {
  let url
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return { error: 'That is not a valid address.' }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { error: 'Use an http or https address.' }
  if (url.username || url.password) return { error: 'Addresses with credentials are not supported.' }
  try {
    const addresses = await lookup(url.hostname, { all: true })
    if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) return { error: 'Only public websites can be read.' }
  } catch {
    return { error: `Could not find ${url.hostname}.` }
  }
  return { url: url.href }
}

let browserPromise = null
async function browser() {
  if (!browserPromise) {
    const { chromium } = await import('playwright')
    // Playwright's own Chromium when installed, otherwise the system Chrome the tests use.
    browserPromise = chromium.launch({ headless: true }).catch(() => chromium.launch({ headless: true, channel: 'chrome' }))
    browserPromise.catch(() => { browserPromise = null })
  }
  return browserPromise
}

/** Runs in the page: computed styles of representative elements, colors as hex. */
function collect() {
  const canvas = document.createElement('canvas').getContext('2d')
  // Normalize any CSS color (rgb, oklch, named) to #rrggbb, or null when transparent or invalid.
  const hex = (value) => {
    if (!value || value === 'transparent') return null
    // Alpha is the fourth value of rgba(r, g, b, a), or follows a slash: rgb(r g b / a), oklch(l c h / a).
    // rgb(r, g, b) has none: its last value is blue.
    const alpha = /^rgba\((?:[^,)]*,){3}\s*([\d.]+%?)\s*\)$|\/\s*([\d.]+%?)\s*\)$/.exec(value.trim())
    if (alpha) {
      const a = alpha[1] ?? alpha[2]
      if (parseFloat(a) / (a.endsWith('%') ? 100 : 1) < 0.5) return null
    }
    canvas.fillStyle = '#010203'
    canvas.fillStyle = value
    const out = canvas.fillStyle
    if (out === '#010203' && value.replace(/\s/g, '') !== '#010203') return null
    return /^#[0-9a-f]{6}$/i.test(out) ? out.toLowerCase() : null
  }
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return r.width > 8 && r.height > 8 && r.top < innerHeight * 3 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.5
  }
  const backgroundOf = (el) => {
    for (let node = el; node; node = node.parentElement) {
      const c = hex(getComputedStyle(node).backgroundColor)
      if (c) return c
    }
    return '#ffffff'
  }
  const sample = (selector, limit) => [...document.querySelectorAll(selector)].filter(visible).slice(0, limit)

  const body = document.body
  const bodyStyle = getComputedStyle(body)
  // A button's fill can sit on the element, on its ::before or ::after (Duolingo),
  // or on a child that covers most of it (Spotify). Returns the fill and its corner radius.
  const fillOf = (el, r) => {
    const own = getComputedStyle(el)
    const color = hex(own.backgroundColor)
    if (color) return { color, radius: parseFloat(own.borderTopLeftRadius) || 0 }
    for (const pseudo of ['::before', '::after']) {
      const ps = getComputedStyle(el, pseudo)
      const c = ps.content !== 'none' && ps.display !== 'none' ? hex(ps.backgroundColor) : null
      if (c) return { color: c, radius: parseFloat(ps.borderTopLeftRadius) || 0 }
    }
    for (const child of [...el.querySelectorAll('*')].slice(0, 20)) {
      const cr = child.getBoundingClientRect()
      if (cr.width * cr.height < r.width * r.height * 0.6) continue
      const cs = getComputedStyle(child)
      const c = hex(cs.backgroundColor)
      if (c) return { color: c, radius: parseFloat(cs.borderTopLeftRadius) || 0 }
    }
    return null
  }
  // Anything clickable of button size with a fill or a border counts, whatever its
  // class names: many sites style plain links as their main buttons (Notion).
  // Clickables with neither are links, read below.
  const buttons = sample('button, [role="button"], input[type="submit"], input[type="button"], a', 400).flatMap((el) => {
    const r = el.getBoundingClientRect()
    if (r.height < 20 || r.height > 88 || r.width < 40 || r.width > 480) return []
    const cs = getComputedStyle(el)
    const fill = fillOf(el, r)
    const borderWidth = parseFloat(cs.borderTopWidth) || 0
    const border = borderWidth >= 1 ? hex(cs.borderTopColor) : null
    if (!fill && !border) return []
    return [{ bg: fill?.color ?? null, fg: hex(cs.color), border, borderWidth, radius: fill ? fill.radius : parseFloat(cs.borderTopLeftRadius) || 0, height: r.height, area: r.width * r.height, top: r.top }]
  }).slice(0, 40)
  const links = sample('main a, article a, p a, nav a, a', 60).map((el) => hex(getComputedStyle(el).color)).filter(Boolean)
  const inputs = sample('input[type="text"], input[type="email"], input[type="search"], input:not([type]), textarea, select', 10).map((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0)

  // Large colored areas in the first screens: hero, header, banners, cards.
  const surfaces = []
  for (const el of [...document.querySelectorAll('body *')].slice(0, 4000)) {
    const c = hex(getComputedStyle(el).backgroundColor)
    if (!c || !visible(el)) continue
    const r = el.getBoundingClientRect()
    if (r.top > innerHeight * 2) continue
    surfaces.push({ color: c, area: r.width * r.height })
  }
  // Logo and header icon colors: fills and strokes of visible SVGs in the page's
  // top band. Lower down, a `nav` is often part of a product screenshot drawn in
  // HTML (Linear), whose icons are not the brand. Each SVG gives each of its
  // colors once, so an icon of many shapes counts no more than a simple one.
  const logo = []
  const svgs = new Set([...document.querySelectorAll('header svg, nav svg, [class*="logo" i] svg, svg[class*="logo" i], a[href="/"] svg')])
  for (const svg of svgs) {
    if (logo.length >= 60) break
    const r = svg.getBoundingClientRect()
    if (r.width < 8 || r.height < 8 || r.top > 160) continue
    const colors = new Set()
    for (const el of [svg, ...svg.querySelectorAll('*')]) {
      const cs = getComputedStyle(el)
      for (const value of [cs.fill, cs.stroke]) {
        const c = value && value !== 'none' ? hex(value) : null
        if (c) colors.add(c)
      }
    }
    logo.push(...colors)
  }

  // Custom properties declared on :root in readable stylesheets, with brand-like or status-like names.
  const vars = {}
  const rootStyle = getComputedStyle(document.documentElement)
  const NAME = /(brand|primary|accent|success|danger|error|critical|warning|info)/i
  for (const sheet of document.styleSheets) {
    let rules
    try { rules = sheet.cssRules } catch { continue }
    for (const rule of rules ?? []) {
      if (!rule.style || !/(^|,)\s*(:root|html)\b/.test(rule.selectorText ?? '')) continue
      for (const name of rule.style) {
        if (!name.startsWith('--') || !NAME.test(name) || Object.keys(vars).length >= 80) continue
        const c = hex(rootStyle.getPropertyValue(name).trim())
        if (c) vars[name] = c
      }
    }
  }

  return {
    themeColor: hex(document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? ''),
    background: backgroundOf(body),
    text: hex(bodyStyle.color),
    fontFamily: bodyStyle.fontFamily,
    fontSize: parseFloat(bodyStyle.fontSize) || 16,
    surfaces,
    logo,
    buttons,
    links,
    inputRadii: inputs,
    vars,
  }
}

/** Renders `url` and returns the raw readings. Aborting `signal` closes the page, which rejects the read. */
export async function readPage(url, { signal } = {}) {
  const b = await browser()
  const context = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light', javaScriptEnabled: true })
  // Block requests that would reach the local network, including after redirects.
  await context.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname
    if (host === 'localhost' || (isIP(host) && isPrivateAddress(host))) return route.abort()
    return route.continue()
  })
  const stop = () => context.close().catch(() => {})
  signal?.addEventListener('abort', stop, { once: true })
  try {
    if (signal?.aborted) throw new Error('Read aborted.')
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT })
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
    const readings = await page.evaluate(collect)
    return { url: page.url(), title: await page.title(), readings }
  } finally {
    signal?.removeEventListener('abort', stop)
    await stop()
  }
}
