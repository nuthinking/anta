import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { decodeState, defaultState, encodeState, stateFor } from '../site/src/components/theme-configurator/model.ts'
import { readTemplates } from '../site/src/components/theme-configurator/templates.ts'
import { MIN_WIDTH, layout } from '../site/src/components/theme-configurator/layout.ts'
import { harmonizedStatus, renderShipped, renderTheme } from '../site/src/components/theme-configurator/generate.ts'
import { shippedSeeds } from '../site/src/components/theme-configurator/rederive.ts'
import { hexToOklch } from '../site/src/components/theme-configurator/color.ts'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')
const tokens = await read('../src/tokens.css')
const t = readTemplates(tokens)

test('the neutral tokens and font sizes come from the shipped tokens.css', () => {
  // bg-1..5, border-1..5, text-1 and text-2 read the neutral seed; text-3..5 mix text-2.
  assert.deepEqual(t.neutral.map((n) => n.prop).sort(), [
    '--bg-1', '--bg-2', '--bg-3', '--bg-4', '--bg-5',
    '--border-1', '--border-2', '--border-3', '--border-4', '--border-5',
    '--text-1', '--text-2',
  ])
  assert.deepEqual(t.neutral.find((n) => n.prop === '--bg-3'), {
    prop: '--bg-3',
    light: 'oklch(from var(--anta-seed-neutral) 0.97 0.004 h)',
    dark: 'oklch(from var(--anta-seed-neutral) 0.177 0.005 h)',
  })
  assert.equal(t.fontSizes['--font-size-medium'], 15)
})

test('reading fails loudly when tokens.css changes shape', () => {
  assert.throws(() => readTemplates('a-button { color: red; }'), /token blocks not found/)
  assert.throws(() => readTemplates(tokens.replaceAll('var(--anta-seed-neutral)', 'var(--other-seed)')), /neutral tokens not found/)
  assert.throws(() => readTemplates(tokens.replaceAll('--font-size-', '--type-size-')), /font sizes not found/)
})

test('the default state generates no theme', () => {
  assert.equal(renderTheme(t, defaultState()), '')
})

test('a brand change emits only seeds, unlayered like tokens.css', () => {
  const state = defaultState()
  state.seeds.brand = '#0f766e'
  const css = renderTheme(t, state)
  assert.match(css, /^@layer base, anta, components, utilities;/)
  // The brand seed, the default Tinted neutral turning with it, and the status colors following it.
  assert.match(css, /\n:root, \.light \{\n  --anta-seed-neutral: oklch\([^)]+\);\n  --anta-seed-brand: #0f766e;\n  --anta-seed-info: #[0-9a-f]{6};/)
  assert.doesNotMatch(css, /--button-|--bg-|--text-|@layer anta\.theme \{/)
  // With a custom neutral and custom status colors, only the brand seed changes.
  const fixed = { ...state, neutral: 'custom', status: 'custom' }
  assert.match(renderTheme(t, fixed), /\n:root, \.light \{\n  --anta-seed-brand: #0f766e;\n\}/)
})

test('the Neutral control tints or greys the neutral tokens', () => {
  // Tinted is the default: Anta's brand gives Anta's own neutral, so nothing is written.
  assert.equal(defaultState().neutral, 'tinted')
  // A new brand turns Anta's neutral grey by the same hue step (teal 186.39° + 33.87° = 220.26°).
  const tinted = { ...defaultState(), seeds: { ...defaultState().seeds, brand: '#0f766e' } }
  assert.match(renderTheme(t, tinted), /--anta-seed-neutral: oklch\(0\.4822 0\.0187 220\.26\d*\);/)
  const custom = { ...defaultState(), neutral: 'custom', seeds: { ...defaultState().seeds, neutral: '#777777' } }
  assert.match(renderTheme(t, custom), /--anta-seed-neutral: #777777;/)
  // Grey drops the chroma of every neutral token, in both modes, and leaves the seed alone.
  const css = renderTheme(t, { ...defaultState(), neutral: 'grey' })
  assert.match(css, /:root, \.light \{[^}]*--bg-3: oklch\(from var\(--anta-seed-neutral\) 0\.97 0 h\);/)
  assert.match(css, /:root, \.light \{[^}]*--text-2: oklch\(from var\(--anta-seed-neutral\) 0\.3 0 h\);/)
  assert.match(css, /\.dark \{[^}]*--bg-3: oklch\(from var\(--anta-seed-neutral\) 0\.177 0 h\);/)
  assert.doesNotMatch(css, /--anta-seed-neutral:|-brand:/)
  // bg-1 has no chroma in either mode, so it is not written.
  assert.doesNotMatch(css, /--bg-1:/)
})

test('status colors follow the brand by default, relative to the base brand', () => {
  // Anta's brand gives Anta's status colors: the default theme is still empty.
  assert.equal(defaultState().status, 'brand')
  // A teal brand moves them, but each keeps its meaning (hue within 15°).
  const teal = { ...defaultState(), seeds: { ...defaultState().seeds, brand: '#0f766e' } }
  const css = renderTheme(t, teal)
  for (const tone of ['info', 'success', 'warning', 'critical']) {
    const m = new RegExp(`--anta-seed-${tone}: (#[0-9a-f]{6});`).exec(css)
    assert.ok(m, tone)
    const dh = Math.abs(((hexToOklch(m[1]).h - hexToOklch(defaultState().seeds[tone]).h + 540) % 360) - 180)
    assert.ok(dh <= 15.5, `${tone} hue moved ${dh}`)
  }
  assert.equal(harmonizedStatus('#c9302c', '#5f4bc3', '#5f4bc3'), '#c9302c')
  // Custom status colors are used as picked.
  const custom = { ...teal, status: 'custom', seeds: { ...teal.seeds, critical: '#ff0000' } }
  assert.match(renderTheme(t, custom), /--anta-seed-critical: #ff0000;/)
})

test('type controls write font tokens', () => {
  const state = { ...defaultState(), type: { font: 'system', size: 2 } }
  const css = renderTheme(t, state)
  assert.match(css, /--sans-serif: system-ui,/)
  assert.match(css, /--font-size-medium: 16px;/)
  assert.doesNotMatch(css, /@layer anta\.theme \{/)
})

test('corners write component rules in the theme layer', () => {
  assert.equal(renderTheme(t, { ...defaultState(), corners: 1 }), '')
  for (const corners of [0, 2]) {
    const css = renderTheme(t, { ...defaultState(), corners })
    assert.match(css, /@layer anta\.theme \{/)
    assert.doesNotMatch(css, /:root, \.light \{/)
  }
})

test('a base starts at its own corners, and Soft undoes a theme\'s own', async () => {
  // Default and Antune are Soft; Antithesis has pill buttons and tabs, so it starts at Round.
  assert.deepEqual(['default', 'antune', 'antithesis'].map((base) => stateFor(base).corners), [1, 1, 2])
  const css = await read('../src/theme-antithesis.css')
  const own = shippedSeeds(css)
  const state = stateFor('antithesis', own)
  // Its own level writes nothing; the link leaves it out.
  assert.equal(renderShipped(t, state, css, own), css)
  assert.equal(decodeURIComponent(encodeState(state, () => own)), '{"v":3,"base":"antithesis"}')
  assert.equal(decodeState(encodeState(state, () => own), () => own).corners, 2)
  // Soft sends each radius back to Anta's, including the pill tab track.
  const soft = renderShipped(t, { ...state, corners: 1 }, css, own)
  assert.match(soft, /--_radius: revert-layer;/)
  assert.match(soft, /a-tabs:not\(\[round\], \[data-steps\], \[priority="secondary"\], \[priority="tertiary"\]\) \{\s*border-radius: revert-layer;/)
  assert.equal(decodeState(encodeState({ ...state, corners: 1 }, () => own), () => own).corners, 1)
  // On Default, Soft is Anta's own and never writes revert-layer.
  assert.doesNotMatch(renderTheme(t, { ...defaultState(), corners: 0 }), /revert-layer/)
})

test('the preview fills its space and zooms out only below a screen\'s minimum width', () => {
  for (let available = 200; available <= 3000; available += 7) {
    const { zoom, width } = layout(available)
    assert.equal(width, available)
    assert.ok(zoom > 0 && zoom <= 1)
    // A screen at its minimum width, zoomed, never exceeds the space.
    if (zoom < 1) assert.ok(MIN_WIDTH * zoom + 32 <= available + 0.01, `${available}`)
  }
  assert.equal(layout(MIN_WIDTH + 32).zoom, 1)
  assert.equal(layout(2400).zoom, 1)
  // A 360px phone: screens zoom out to fit.
  assert.deepEqual(layout(358), { zoom: 0.5093, width: 358 })
})

test('the link round-trips and rejects junk', () => {
  const state = defaultState()
  state.seeds.brand = '#0f766e'
  state.neutral = 'grey'
  state.status = 'custom'
  state.type = { font: 'humanist', size: 0 }
  state.corners = 2
  assert.deepEqual(decodeState(encodeState(state)), state)
  assert.equal(decodeURIComponent(encodeState(defaultState())), '{"v":3}')
  assert.equal(decodeState(encodeURIComponent(JSON.stringify({ type: { font: 'x; } body {' } }))).type.font, 'default')
  assert.deepEqual(decodeState('%7B%22seeds%22%3A%7B%22brand%22%3A%22javascript%3A%22%7D%7D').seeds, defaultState().seeds)
  assert.equal(decodeState(encodeURIComponent(JSON.stringify({ base: 'other', corners: 7 }))).base, 'default')
  assert.deepEqual(decodeState('not json'), defaultState())
})

test('links store seeds as changes from the base theme', () => {
  const own = { ...defaultState().seeds, brand: '#cc4636' }
  const seedsFor = (base) => (base === 'antithesis' ? own : defaultState().seeds)
  const state = stateFor('antithesis', own)
  assert.equal(decodeURIComponent(encodeState(state, seedsFor)), '{"v":3,"base":"antithesis"}')
  assert.deepEqual(decodeState(encodeState(state, seedsFor), seedsFor), state)
})

test('shipped themes re-derive for new seeds and reproduce themselves at their own', async () => {
  for (const name of ['antune', 'antithesis']) {
    const css = await read(`../src/theme-${name}.css`)
    const own = shippedSeeds(css)
    const state = stateFor(name, own)
    // Unchanged: the file as shipped, byte for byte.
    assert.equal(renderShipped(t, state, css, own), css)
    // A new brand moves brand lines only; lines and comments stay in place.
    const teal = renderShipped(t, { ...state, neutral: 'custom', status: 'custom', seeds: { ...own, brand: '#0f766e' } }, css, own)
    const before = css.split('\n')
    const after = teal.split('\n')
    const changed = before.filter((line, i) => line !== after[i])
    assert.ok(changed.length > 20, `${name}: brand lines change`)
    assert.ok(changed.every((line) => /brand|focus|seed/i.test(line) || !/(success|warning|critical|info)\b/.test(line)), `${name}: status lines stay`)
    assert.ok(before.filter((l) => l.includes('/*')).every((l) => after.includes(l)), `${name}: comments stay`)
    // Type and shape controls append after the theme.
    const large = renderShipped(t, { ...state, type: { ...state.type, size: 2 } }, css, own)
    assert.ok(large.startsWith(css.trimEnd()))
    assert.match(large, /--font-size-medium: 16px;/)
  }
})
