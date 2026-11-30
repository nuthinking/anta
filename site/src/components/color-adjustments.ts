/**
 * Copy and variables for the Color adjustments demo on /theming. The island and
 * the Markdown export both read this module. Default values come from
 * `src/tokens.css`: the island reads them from the preview document, and the
 * export parses the stylesheet.
 */

export type LimitKey = 'solid' | 'fg' | 'flip'

export interface Limit {
  key: LimitKey
  title: string
  description: string
  /** One variable sets a point; two set a range, lower bound first. */
  variables: string[]
}

export const LIMITS: Limit[] = [
  {
    key: 'solid',
    title: 'Button lightness',
    description:
      'How dark or light a filled button, checkbox or switch may be. A wide range keeps more of your color. A narrower one makes fills stand out more from the page.',
    variables: ['--anta-solid-l-min', '--anta-solid-l-max'],
  },
  {
    key: 'fg',
    title: 'Text lightness',
    description:
      'How dark or light colored text and links may be. The end nearest the page color decides how readable toned text is.',
    variables: ['--anta-fg-l-min', '--anta-fg-l-max'],
  },
  {
    key: 'flip',
    title: 'Label color',
    description:
      'The label on a filled button is white on darker fills and dark on lighter ones. This sets where it switches.',
    variables: ['--anta-on-solid-flip'],
  },
]

export const ADJUSTMENT_VARIABLES = LIMITS.flatMap((limit) => limit.variables)

/** Example seeds offered next to the picker. */
export const SWATCHES = [
  { label: 'Purple', color: '#5f4bc3' },
  { label: 'Teal', color: '#0f766e' },
  { label: 'Orange', color: '#c37416' },
  { label: 'Yellow', color: '#fde047' },
  { label: 'Lavender', color: '#c4b5fd' },
  { label: 'Navy', color: '#1e2a5a' },
]

/** Messages between the demo and its unthemed preview document. */
export const PREVIEW_MESSAGE = 'anta-color-adjustments'
export const PREVIEW_READY = 'anta-color-adjustments-ready'
