/**
 * What the configurator reads from the shipped `tokens.css`, so it always
 * matches the package. The caller passes the CSS text: the site imports the
 * file with Vite `?raw`, tests read it from disk.
 *
 * Parsing is deliberately strict. If a token this module expects is missing or
 * changes shape, it throws, so a package change fails a test instead of
 * silently producing a wrong theme.
 */

export type Mode = 'light' | 'dark'

/** One token, with its light and dark values. */
export interface Template {
  prop: string
  light: string
  dark: string
}

export interface Templates {
  /** The neutral background, border, and text tokens that read the neutral seed. */
  neutral: Template[]
  /** Pixel font sizes, by token name. */
  fontSizes: Record<string, number>
}

/** A neutral token's value: the neutral seed's hue at a fixed lightness and chroma. */
export const NEUTRAL_SEED_LINE = /^oklch\(from var\(--anta-seed-neutral\) (\S+) (\d*\.?\d+) h\)$/

const normalise = (v: string) => v.replace(/\s+/g, ' ').trim()

/** Unlayered `:root, .light` and `.dark` token blocks of `tokens.css`. */
function tokenBlocks(tokens: string): Record<Mode, string> {
  const lightAt = tokens.indexOf('\n:root,\n.light {')
  const darkAt = tokens.indexOf('\n.dark {')
  if (lightAt < 0 || darkAt < 0 || darkAt < lightAt) throw new Error('tokens.css: token blocks not found')
  return { light: tokens.slice(lightAt, darkAt), dark: tokens.slice(darkAt) }
}

const declarations = (block: string) =>
  new Map([...block.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)].map(([, prop, value]) => [prop, normalise(value)]))

export function readTemplates(tokens: string): Templates {
  const blocks = tokenBlocks(tokens)
  const light = declarations(blocks.light)
  const dark = declarations(blocks.dark)
  const neutral = [...light]
    .filter(([prop, value]) => /^--(bg|border|text)-\d$/.test(prop) && NEUTRAL_SEED_LINE.test(value))
    .map(([prop, value]) => {
      const d = dark.get(prop)
      if (d === undefined || !NEUTRAL_SEED_LINE.test(d)) throw new Error(`tokens.css: ${prop} has no dark value that reads the neutral seed`)
      return { prop, light: value, dark: d }
    })
  if (neutral.length < 10) throw new Error('tokens.css: neutral tokens not found')

  const fontSizes = Object.fromEntries([...tokens.matchAll(/(--font-size-[\w-]+):\s*(\d+(?:\.\d+)?)px;/g)].map((m) => [m[1], Number(m[2])]))
  if (Object.keys(fontSizes).length < 10) throw new Error('tokens.css: font sizes not found')

  return { neutral, fontSizes }
}
