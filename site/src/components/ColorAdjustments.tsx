import { useEffect, useRef, useState } from 'preact/hooks'
import chroma from 'chroma-js'
import { Button, Slider } from '@antadesign/anta'
import ColorPicker from './ColorPicker'
import { LIMITS, PREVIEW_MESSAGE, PREVIEW_READY, PREVIEW_REQUEST, SWATCHES, type Limit } from './color-adjustments'
import styles from './ColorAdjustments.module.css'

/**
 * Color adjustments demo. Pick a seed and drag the lightness limits to see how
 * components adapt the color. The controls set the library's own variables on
 * an unthemed preview document, so the preview shows Anta's default
 * derivation whatever site theme is selected.
 */

type Scheme = 'light' | 'dark'
type Values = Record<string, number>

const clamp = (min: number, v: number, max: number) => Math.min(max, Math.max(min, v))
/** Two decimals, or three when the value has them, such as the 0.566 default. */
const fmt = (n: number) => n.toFixed(3).replace(/0$/, '')

/** OKLCH lightness of a color, or 0.5 while a typed color is incomplete. */
function lightnessOf(color: string) {
  try {
    return chroma(color).oklch()[0]
  } catch {
    return 0.5
  }
}

/** The fill's position on the `--anta-on-solid-flip` scale: the cube root of
 *  its relative luminance, with each channel clipped to sRGB as displayed. */
function fillLuma(seed: string, values: Values) {
  try {
    const [l, c, h] = chroma(seed).oklch()
    const fill = chroma.oklch(
      clamp(values['--anta-solid-l-min'], l, values['--anta-solid-l-max']),
      Math.min(c * values['--anta-solid-c-scale'], values['--anta-solid-c-max']),
      Number.isNaN(h) ? 0 : h,
    )
    return Math.cbrt(fill.luminance())
  } catch {
    return 0.5
  }
}

/** Inline custom properties, which the style type does not list. */
const vars = (v: Record<string, string | number>): any => v

function sentence(limit: Limit, values: Values, seed: string, seedL: number) {
  if (limit.key === 'flip') {
    return fillLuma(seed, values) < values['--anta-on-solid-flip']
      ? 'Your button fill is darker than this point, so its label is white.'
      : 'Your button fill is lighter than this point, so its label is dark.'
  }
  const [min, max] = limit.variables.map((name) => values[name])
  const what = limit.key === 'solid' ? 'buttons use' : 'text uses'
  if (seedL < min) return `Your color is darker than this range, so ${what} the darkest value allowed.`
  if (seedL > max) return `Your color is lighter than this range, so ${what} the lightest value allowed.`
  return `Your color is inside this range, so ${what} it as picked.`
}

interface LimitProps {
  limit: Limit
  values: Values
  defaults: Values
  seed: string
  seedL: number
  onChange: (patch: Values) => void
}

function LimitControl({ limit, values, defaults, seed, seedL, onChange }: LimitProps) {
  const range = limit.variables.length === 2
  const current = limit.variables.map((name) => values[name])
  const changed = limit.variables.some((name) => values[name] !== defaults[name])
  // The dot marks the seed on the ranges and the resulting fill on the label
  // control, since the label follows the fill.
  const fillL = clamp(values['--anta-solid-l-min'], seedL, values['--anta-solid-l-max'])
  const dotL = limit.key === 'flip' ? fillLuma(seed, values) : seedL
  const fillC = `min(calc(c * ${values['--anta-solid-c-scale']}), ${values['--anta-solid-c-max']})`
  const dotColor = limit.key === 'flip' ? `oklch(from ${seed} ${fillL} ${fillC} h)` : seed

  return (
    <section className={styles.limit}>
      <div className={styles.head}>
        <h3>{limit.title}</h3>
        <Button
          size="small"
          priority="secondary"
          label="Reset"
          disabled={!changed}
          onClick={() => onChange(Object.fromEntries(limit.variables.map((name) => [name, defaults[name]])))}
        />
      </div>
      <p>{limit.description}</p>
      <div className={styles.rail}>
        <Slider
          className={`${styles.slider} ${range ? styles.range : ''}`}
          style={range ? vars({ '--ca-lo': current[0], '--ca-hi': current[1] }) : undefined}
          aria-label={limit.title}
          min={0}
          max={1}
          step={0.01}
          value={range ? (current as [number, number]) : current[0]}
          valueDisplay="none"
          trackClick="jump"
          onValueChange={(_e: any, { value }: any) => {
            const next: number[] = Array.isArray(value) ? value : [value]
            onChange(Object.fromEntries(limit.variables.map((name, i) => [name, next[i]])))
          }}
        />
        <span className={styles.dot} style={{ left: `calc(8px + ${dotL} * (100% - 16px))`, background: dotColor }} />
      </div>
      <div className={styles.values}>
        {limit.variables.map((name) => (
          <code key={name}>
            <span className={styles.property}>{name}</span>
            <span className={styles.punctuation}>: </span>
            <span className={styles.number}>{fmt(values[name])}</span>
          </code>
        ))}
      </div>
      <p className={styles.result}>{sentence(limit, values, seed, seedL)}</p>
    </section>
  )
}

export default function ColorAdjustments() {
  const [seed, setSeed] = useState(SWATCHES[2].color)
  // ColorPicker reads `value` only at mount, so a swatch remounts it.
  const [pickerKey, setPickerKey] = useState(0)
  // Start in the site's scheme.
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const [defaults, setDefaults] = useState<Record<Scheme, Values> | null>(null)
  const [values, setValues] = useState<Record<Scheme, Values> | null>(null)
  const [height, setHeight] = useState(320)
  // Counts preview loads, so a reloaded preview receives the current state.
  const [loads, setLoads] = useState(0)
  const frame = useRef<HTMLIFrameElement>(null)
  const scheme: Scheme = dark ? 'dark' : 'light'

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return
      if (event.data?.type !== PREVIEW_READY) return
      if (typeof event.data.height === 'number') setHeight(event.data.height)
      if (event.data.defaults) {
        setDefaults(event.data.defaults)
        setValues((prev) => prev ?? structuredClone(event.data.defaults))
        setLoads((n) => n + 1)
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])

  useEffect(() => {
    if (!values) return
    frame.current?.contentWindow?.postMessage({ type: PREVIEW_MESSAGE, seed, dark, values: values[scheme] }, location.origin)
  }, [seed, dark, values, loads])

  const seedL = lightnessOf(seed)
  const patch = (change: Values) =>
    setValues((all) => (all ? { ...all, [scheme]: { ...all[scheme], ...change } } : all))

  return (
    <div className={styles.demo} style={vars({ '--ca-seed': seed })}>
      <section className={styles.limit}>
        <h3>Seed color</h3>
        <p>Any seed, or a custom tone color. Every one goes through the same limits.</p>
        <ColorPicker key={pickerKey} inline value={seed} label="Seed color" onChange={setSeed}>
          <div className={styles.swatches}>
            {SWATCHES.map((swatch) => (
              <Button
                key={swatch.color}
                size="small"
                priority="quaternary"
                className={styles.swatchButton}
                aria-label={swatch.label}
                aria-pressed={seed.toLowerCase() === swatch.color ? 'true' : 'false'}
                onClick={() => {
                  setSeed(swatch.color)
                  setPickerKey((k) => k + 1)
                }}
              >
                <span className={styles.swatch} style={{ background: swatch.color }} />
              </Button>
            ))}
          </div>
          {/* Like the site's top-bar toggle, the icon shows the mode it switches to.
              The mode also selects which limits the sliders below edit. */}
          <Button
            className={styles.scheme}
            priority="tertiary"
            tone="neutral"
            size="small"
            icon={dark ? 'sun' : 'moon'}
            label={dark ? 'Light mode' : 'Dark mode'}
            onClick={() => setDark((d) => !d)}
          />
        </ColorPicker>
      </section>

      {values && defaults
        ? LIMITS.map((limit) => (
            <LimitControl
              key={limit.key}
              limit={limit}
              values={values[scheme]}
              defaults={defaults[scheme]}
              seed={seed}
              seedL={seedL}
              onChange={patch}
            />
          ))
        : null}

      <section className={styles.limit}>
        <h3>Preview</h3>
        <div className={styles.preview}>
          <iframe
            ref={frame}
            src="/color-adjustments-preview/"
            title="Component preview"
            style={{ height: `${height}px` }}
            onLoad={() => frame.current?.contentWindow?.postMessage({ type: PREVIEW_REQUEST }, location.origin)}
          />
        </div>
      </section>
    </div>
  )
}
