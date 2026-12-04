import chroma from 'chroma-js'

/** Okabe-Ito, in its published order, with the gray variant of the eighth color. */
export const OKABE_ITO = ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00', '#CC79A7', '#999999']

export interface BasePalette {
  id: string
  name: string
  colors: string[]
}

/** Published categorical palettes the brand can be built into, each in its own order. */
export const BASE_PALETTES: BasePalette[] = [
  { id: 'mixpanel', name: 'Mixpanel', colors: ['#7856FF', '#FF7557', '#80E1D9', '#F8BC3B', '#B2596E', '#72BEF4', '#FFB27A', '#0D7EA0', '#3BA974', '#FEBBB2', '#CA80DC', '#5BB7AF'] },
  { id: 'okabe-ito', name: 'Okabe-Ito', colors: OKABE_ITO },
  { id: 'tableau-10', name: 'Tableau 10', colors: ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948', '#b07aa1', '#ff9da7', '#9c755f', '#bab0ac'] },
  { id: 'observable-10', name: 'Observable 10', colors: ['#4269d0', '#efb118', '#ff725c', '#6cc5b0', '#3ca951', '#ff8ab7', '#a463f2', '#97bbf5', '#9c6b4e', '#9498a0'] },
  { id: 'petroff-6', name: 'Petroff 6', colors: ['#5790fc', '#f89c20', '#e42536', '#964a8b', '#9c9ca1', '#7a21dd'] },
  { id: 'petroff-8', name: 'Petroff 8', colors: ['#1845fb', '#ff5e02', '#c91f16', '#c849a9', '#adad7d', '#86c8dd', '#578dff', '#656364'] },
  { id: 'petroff-10', name: 'Petroff 10', colors: ['#3f90da', '#ffa90e', '#bd1f01', '#94a4a2', '#832db6', '#a96b59', '#e76300', '#b9ac70', '#717581', '#92dadd'] },
  { id: 'colorbrewer-set2', name: 'ColorBrewer Set2', colors: ['#66c2a5', '#fc8d62', '#8da0cb', '#e78ac3', '#a6d854', '#ffd92f', '#e5c494', '#b3b3b3'] },
  { id: 'colorbrewer-set3', name: 'ColorBrewer Set3', colors: ['#8dd3c7', '#ffffb3', '#bebada', '#fb8072', '#80b1d3', '#fdb462', '#b3de69', '#fccde5', '#d9d9d9', '#bc80bd', '#ccebc5', '#ffed6f'] },
  { id: 'ibm-carbon', name: 'IBM Carbon', colors: ['#6929c4', '#1192e8', '#005d5d', '#9f1853', '#fa4d56', '#570408', '#198038', '#002d9c', '#ee538b', '#b28600', '#009d9a', '#012749', '#8a3800', '#a56eff'] },
]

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
  /** The palette to adapt.
   * @defaultValue OKABE_ITO */
  base?: string[]
  /** Number of colors to return. Past the base palette's length the colors repeat, faded.
   * @defaultValue the base palette's length */
  count?: number
}

export interface ChartPalette {
  /** Series colors in order. The brand is first. Past the base palette's
   * length, the colors repeat at half strength against the background. */
  colors: string[]
  /** Index in the base palette of the color the brand replaced. */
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
 * The base palette is adapted toward the brand's saturation and lightness, the
 * color closest to the brand is replaced by the brand, and the palette starts
 * from that position. Hues of the other colors are not changed.
 */
export function chartPalette(brand: string, { saturation, lightness, background, base: source = OKABE_ITO, count = source.length }: ChartPaletteOptions): ChartPalette {
  const seed = toLch(brand)
  const base = source.map(toLch)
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
