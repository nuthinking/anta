/**
 * Turns configurator state into CSS. Pure: no DOM, no Preact, so it runs in
 * `node --test`.
 *
 * Anta derives every color from its seeds, so a theme built on Default sets
 * seeds and little else. The theme file contains only what differs from Anta.
 */
import type { Tone } from '../theming-lab-formulas.ts'
import { FONTS, defaultState, type ThemeState } from './model.ts'
import { cornerRules } from './corners.ts'
import { hexToOklch, oklchToHex } from './color.ts'
import { rederive } from './rederive.ts'
import { NEUTRAL_SEED_LINE, type Templates } from './templates.ts'

const fmt = (n: number) => String(+n.toFixed(4))

export const STATUS_TONES = ['info', 'success', 'warning', 'critical'] as const

/**
 * Effective seed per tone, after the Neutral and Status controls. `own` is the
 * base's own seeds: Anta's for Default.
 */
export function effectiveSeeds(state: ThemeState, own: Record<Tone, string> = defaultState().seeds): Record<Tone, string> {
  const seeds = { ...state.seeds }
  if (state.status === 'brand') for (const tone of STATUS_TONES) seeds[tone] = harmonizedStatus(own[tone], state.seeds.brand, own.brand)
  if (state.neutral === 'tinted') seeds.neutral = tintedNeutral(state.seeds.brand, own)
  else if (state.neutral === 'grey') seeds.neutral = own.neutral
  return seeds
}

/** How far a status hue leans toward a brand: a quarter of the gap, at most 15°. */
const lean = (statusHue: number, brandHue: number) => {
  const gap = ((brandHue - statusHue + 540) % 360) - 180
  return Math.sign(gap) * Math.min(15, Math.abs(gap) / 4)
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/**
 * A status color that follows the brand. Everything is relative to the base's
 * own brand, so that brand gives the base's own status color exactly. The hue
 * moves at most 8° and chroma at most 15%, so each status keeps its meaning:
 * red stays red. Lightness follows half the brand's change.
 */
export function harmonizedStatus(status: string, brand: string, ownBrand: string): string {
  if (brand.toLowerCase() === ownBrand.toLowerCase()) return status
  const s = hexToOklch(status)
  const b = hexToOklch(brand)
  const o = hexToOklch(ownBrand)
  const h = (s.h + clamp(lean(s.h, b.h) - lean(s.h, o.h), -8, 8) + 360) % 360
  const c = s.c * clamp(b.c / Math.max(o.c, 1e-4), 0.85, 1.15)
  const l = clamp(s.l + (b.l - o.l) / 2, 0.4, 0.75)
  return oklchToHex({ l, c, h })
}

/**
 * Tinted keeps the base's own neutral, a low-chroma grey whose hue sits a
 * fixed step from the brand's, and turns its hue with the brand. The base's
 * brand therefore gives exactly the base's neutral.
 */
export function tintedNeutral(brand: string, own: Record<Tone, string> = defaultState().seeds): string {
  if (brand.toLowerCase() === own.brand) return own.neutral
  const ownBrand = hexToOklch(own.brand)
  const ownNeutral = hexToOklch(own.neutral)
  const h = (hexToOklch(brand).h + ownNeutral.h - ownBrand.h + 360) % 360
  return `oklch(${fmt(ownNeutral.l)} ${fmt(ownNeutral.c)} ${fmt(h)})`
}

const TEXT_SIZE = [0.92, 1, 1.08] as const

function typeLines(t: Templates, state: ThemeState): string[] {
  const lines: string[] = []
  const font = FONTS.find((f) => f.id === state.type.font)
  if (font?.stack) lines.push(`--sans-serif: ${font.stack};`)
  const k = TEXT_SIZE[state.type.size]
  if (k !== 1) for (const [name, px] of Object.entries(t.fontSizes)) lines.push(`${name}: ${Math.round(px * k)}px;`)
  return lines
}

const block = (selector: string, lines: string[], indent = '') =>
  lines.length ? `${indent}${selector.replace(/\n/g, `\n${indent}`)} {\n${lines.map((l) => `${indent}  ${l}`).join('\n')}\n${indent}}` : ''

/** A neutral token with its chroma dropped, for the Grey neutral. */
const grey = (value: string) => value.replace(NEUTRAL_SEED_LINE, (_, l) => `oklch(from var(--anta-seed-neutral) ${l} 0 h)`)

/**
 * The theme file for a theme built on Default. Empty when nothing differs.
 *
 * Seeds, role tokens and type tokens stay unlayered, as in `tokens.css` and
 * both shipped themes: a layered override of an unlayered token loses. The
 * file must load after `tokens.css`. Component rules go in `@layer anta.theme`.
 */
export function renderTheme(t: Templates, state: ThemeState): string {
  const d0 = defaultState().seeds
  const seeds = effectiveSeeds(state)

  const rootLines = (Object.keys(seeds) as Tone[]).filter((k) => seeds[k] !== d0[k]).map((k) => `--anta-seed-${k}: ${seeds[k]};`)
  rootLines.push(...typeLines(t, state))
  const darkLines: string[] = []
  if (state.neutral === 'grey') {
    for (const token of t.neutral) {
      if (grey(token.light) !== token.light) rootLines.push(`${token.prop}: ${grey(token.light)};`)
      if (grey(token.dark) !== token.dark) darkLines.push(`${token.prop}: ${grey(token.dark)};`)
    }
  }

  const layered: string[] = []
  if (state.type.titles === 'serif') {
    layered.push(block('a-title:is([level="1"], [level="2"], [level="3"]):not([font])', ['font-family: var(--serif);'], '  '))
  }
  layered.push(...cornerRules(state.corners).map((b) => b.replace(/^/gm, '  ')))

  const tokens = [block(':root, .light', rootLines), block('.dark', darkLines)].filter(Boolean)
  const components = layered.filter(Boolean)
  if (!tokens.length && !components.length) return ''
  const parts = ['@layer base, anta, components, utilities;\n@layer anta.reset, anta.components, anta.theme;', ...tokens]
  if (components.length) parts.push(`@layer anta.theme {\n${components.join('\n\n')}\n}`)
  return `${parts.join('\n\n')}\n`
}

const LAYER_HEADER = /^@layer base, anta, components, utilities;\n@layer anta\.reset, anta\.components, anta\.theme;\n\n/

/**
 * A shipped theme (Antune, Antithesis) re-derived for the state's seeds (see
 * `rederive.ts`), followed by the type and corner controls. The theme's own
 * seeds and Anta's type and corners give back the shipped file.
 */
export function renderShipped(t: Templates, state: ThemeState, css: string, own: Record<Tone, string>): string {
  const to = effectiveSeeds(state, own)
  // The neutral seed may be an oklch() string (Tinted); rederive works in hex.
  const toHex = { ...to, neutral: to.neutral.startsWith('#') ? to.neutral : oklchToHex(parseOklch(to.neutral)) }
  let out = rederive(css, own, toHex, { greyNeutral: state.neutral === 'grey' })
  // Seeds the theme does not declare still drive Anta's formula tokens it leaves alone.
  const added = (Object.keys(to) as Tone[]).filter((k) => to[k] !== own[k] && !new RegExp(`--anta-seed-${k}\\s*:`).test(css))
  if (added.length) out = `${out.trimEnd()}\n\n:root, .light {\n${added.map((k) => `  --anta-seed-${k}: ${to[k]};`).join('\n')}\n}\n`
  const extras = renderTheme(t, { ...defaultState(), type: state.type, corners: state.corners })
  if (extras) out = `${out.trimEnd()}\n\n/* Type and shape from the theme configurator. */\n${extras.replace(LAYER_HEADER, '')}`
  return out
}

function parseOklch(value: string) {
  const [l, c, h] = value.replace(/^oklch\(|\)$/g, '').trim().split(/\s+/).map(Number)
  return { l, c, h }
}
