import chroma from 'chroma-js'

/** Okabe-Ito, in its published order, with the gray variant of the eighth color. */
export const OKABE_ITO = ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00', '#CC79A7', '#999999']

/** How much of a repeated color remains; the rest is the background. */
const REPEAT_STRENGTH = 0.5

/** Below this WCAG ratio a brand color is hard to see as a chart mark. */
const BRAND_MIN_CONTRAST = 3
/** Base colors with less chroma than this have no meaningful hue or saturation to adapt. */
const GRAY_CHROMA = 0.03

interface Lch { l: number; c: number; h: number }

export interface ChartPaletteOptions {
  /** How far the other colors move toward the brand's saturation, 0 to 1. */
  saturation: number
  /** How far the set moves toward the brand's lightness, 0 to 1. */
  lightness: number
  /** The surface the charts sit on, for the brand contrast check and the repeated colors. */
  background: string
  /** Number of colors to return. Past the eight base colors the palette repeats, faded.
   * @defaultValue 8 */
  count?: number
}

export interface ChartPalette {
  /** Series colors in order. The brand is first. From the ninth on, the first
   * eight repeat at half strength against the background. */
  colors: string[]
  /** Index in `OKABE_ITO` of the color the brand replaced. */
  replaced: number
  /** True when the brand was too close to the background and its lightness was moved. */
  brandAdjusted: boolean
}

function toLch(hex: string): Lch {
  const [l, c, h] = chroma(hex).oklch()
  return { l, c, h: Number.isNaN(h) ? 0 : h }
}

/** Reduces chroma until the color fits sRGB, so hue and lightness survive. */
function toHex({ l, c, h }: Lch): string {
  const lightness = Math.min(1, Math.max(0, l))
  let chromaValue = c
  while (chromaValue > 0 && chroma.oklch(lightness, chromaValue, h).clipped()) chromaValue -= 0.004
  return chroma.oklch(lightness, Math.max(0, chromaValue), h).hex()
}

function distance(a: string, b: string): number {
  const [l1, a1, b1] = chroma(a).oklab()
  const [l2, a2, b2] = chroma(b).oklab()
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

/**
 * Builds chart series colors from one brand color.
 *
 * Okabe-Ito is adapted toward the brand's saturation and lightness, the color
 * closest to the brand is replaced by the brand, and the palette starts from
 * that position. Hues of the other colors are not changed.
 */
export function chartPalette(brand: string, { saturation, lightness, background, count = OKABE_ITO.length }: ChartPaletteOptions): ChartPalette {
  const seed = toLch(brand)
  const base = OKABE_ITO.map(toLch)
  const meanLightness = base.reduce((sum, color) => sum + color.l, 0) / base.length

  const adapted = base.map(color => toHex({
    l: color.l + lightness * (seed.l - meanLightness),
    c: color.c < GRAY_CHROMA ? color.c : color.c + saturation * (seed.c - color.c),
    h: color.h,
  }))

  // A dark brand on a dark surface, or a pale one on a light surface, is moved
  // in lightness only until it can be seen.
  const step = chroma(background).luminance() > 0.5 ? -0.01 : 0.01
  let first = chroma(brand).hex()
  let brandAdjusted = false
  for (let l = seed.l; chroma.contrast(first, background) < BRAND_MIN_CONTRAST && l > 0 && l < 1; l += step) {
    first = toHex({ ...seed, l: l + step })
    brandAdjusted = true
  }

  let replaced = 0
  adapted.forEach((color, index) => {
    if (distance(color, first) < distance(adapted[replaced], first)) replaced = index
  })

  const ring = [first, ...adapted.slice(replaced + 1), ...adapted.slice(0, replaced)]
  // A repeat is the color at half opacity over the background, resolved to a
  // solid color so overlapping marks do not blend into new ones.
  const colors = Array.from({ length: count }, (_, i) => {
    const color = ring[i % ring.length]
    const repeats = Math.floor(i / ring.length)
    return repeats === 0 ? color : chroma.mix(background, color, REPEAT_STRENGTH ** repeats, 'rgb').hex()
  })

  return {
    colors,
    replaced,
    brandAdjusted,
  }
}

/** Smallest OKLab distance between any two of the colors, times 100. */
export function closestPair(colors: string[]): number {
  let smallest = Infinity
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) smallest = Math.min(smallest, distance(colors[i], colors[j]) * 100)
  }
  return smallest
}

/** Lowest WCAG contrast ratio between any of the colors and the background. */
export function lowestContrast(colors: string[], background: string): number {
  return Math.min(...colors.map(color => chroma.contrast(color, background)))
}
