import { useEffect, useRef, useState } from 'preact/hooks'
import chroma from 'chroma-js'
import { Button, Slider } from '@antadesign/anta'
import ColorPicker from './ColorPicker'
import styles from './FillLabelSwitchPreview.module.css'
import { useElements } from './useElements'

const INITIAL_SWITCH = 0.64
const format = (value: number) => String(Math.round(value * 1000) / 1000)

/** Replaces `from` with `to` in a code block's text and in its copy button.
 *  Expressive Code keeps a number in one text node, which this relies on. */
function rewriteCode(block: Element, from: string, to: string) {
  const walker = document.createTreeWalker(block.querySelector('pre') ?? block, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeValue?.includes(from)) node.nodeValue = node.nodeValue.replaceAll(from, to)
  }
  const copy = block.querySelector<HTMLButtonElement>('.copy button[data-code]')
  if (copy) copy.dataset.code = copy.dataset.code!.replaceAll(from, to)
}

const RAMP_STOPS = Array.from({ length: 21 }, (_, i) => i / 20)
const SAMPLES = Array.from({ length: 9 }, (_, i) => (i + 1) / 10)

/**
 * Shows `--anta-fill-label-switch` on a lightness ramp of the picked fill.
 * Sample labels are white left of the switch point and dark right of it.
 * The slider thumb is the switch point, filled with the ramp color there, and
 * a tick below marks the lightness the Button paints: the picked color's, kept
 * within the limits Anta applies to primary fills.
 * The value also updates the CSS block that follows the demo inside the
 * `data-fill-label-switch` container.
 */
export function FillLabelSwitchPreview() {
  useElements()
  const root = useRef<HTMLDivElement>(null)
  const shown = useRef(format(INITIAL_SWITCH))
  const [color, setColor] = useState('#099da2')
  const [value, setValue] = useState(INITIAL_SWITCH)
  const [field, setField] = useState<{ radius: string, border: string }>()
  const [dark, setDark] = useState(false)
  const [l, c, h] = chroma(color).oklch()
  // Anta keeps a primary fill at or below 0.85 in light mode and at or above
  // 0.38 in dark mode (a-button.css); the demo's Button does the same.
  const lightness = Math.round((dark ? Math.max(l, 0.38) : Math.min(l, 0.85)) * 1000) / 1000
  const hue = Number.isNaN(h) ? 0 : h
  const ramp = `linear-gradient(to right, ${RAMP_STOPS.map(stop => `oklch(${stop} ${c} ${hue}) ${stop * 100}%`).join(', ')})`

  useEffect(() => {
    const block = root.current?.closest('[data-fill-label-switch]')?.querySelector('.expressive-code')
    const next = format(value)
    if (!block || next === shown.current) return
    rewriteCode(block, shown.current, next)
    shown.current = next
  }, [value])

  // Themes set the field's radius and border in their own rules, so read them
  // from the Fill input, and again whenever the theme stylesheet changes.
  useEffect(() => {
    const read = () => {
      const part = root.current?.querySelector('a-input')?.shadowRoot?.querySelector('[part~="field"]')
      if (!part) return
      const style = getComputedStyle(part)
      setField({ radius: style.borderTopLeftRadius, border: style.boxShadow })
    }
    read()
    customElements.whenDefined('a-input').then(read)
    // The field animates its border, so wait for the change to finish.
    let timer: ReturnType<typeof setTimeout> | undefined
    const reread = () => { clearTimeout(timer); timer = setTimeout(read, 200) }
    const palette = document.getElementById('palette-link')
    palette?.addEventListener('load', reread)
    return () => { clearTimeout(timer); palette?.removeEventListener('load', reread) }
  }, [])

  // light-dark() follows the used color scheme, so ask the page which one
  // applies here, and again when the site switches between light and dark.
  useEffect(() => {
    const probe = root.current
    if (!probe) return
    // The stylesheet sets an unused outline color with light-dark().
    const read = () => setDark(getComputedStyle(probe).outlineColor === 'rgb(255, 255, 255)')
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] })
    const system = matchMedia('(prefers-color-scheme: dark)')
    system.addEventListener('change', read)
    return () => { observer.disconnect(); system.removeEventListener('change', read) }
  }, [])

  return (
    <div ref={root} className={styles.preview} style={{ '--anta-fill-label-switch': value }}>
      <div className={styles.controls}>
        <ColorPicker size="small" layout="stacked" label="Fill" value={color} onChange={(hex: string) => setColor(hex.slice(0, 7))} />
        <div className={styles.scale}>
          <div className={styles.captions} aria-hidden="true">
            <span>White labels</span>
            <span>Dark labels</span>
          </div>
          <div className={styles.rampArea} style={field && { '--ramp-radius': field.radius, '--ramp-border': field.border }}>
            <div className={styles.ramp} style={{ background: ramp }} aria-hidden="true">
              {[styles.white, styles.dark].map(layer => (
                <div key={layer} className={layer}>
                  {SAMPLES.map(sample => <span key={sample} style={{ left: `${sample * 100}%` }}>Aa</span>)}
                </div>
              ))}
            </div>
            <Slider
              className={styles.slider}
              style={{ '--thumb-color': `oklch(${value} ${c} ${hue})` }}
              aria-label="Switch point"
              valueDisplay="none"
              value={value}
              min={0}
              max={1}
              step={0.001}
              onValueChange={(_, { value }) => setValue(value)}
            />
          </div>
          <div className={styles.pointerTrack} aria-hidden="true">
            <span className={styles.tick} style={{ left: `${lightness * 100}%` }} />
            <span className={styles.pointer} style={{ '--at': lightness }}>Current fill</span>
          </div>
        </div>
      </div>
      <div className={styles.result}>
        <Button className={styles.button} priority="primary" tone={color} label="Button" />
      </div>
    </div>
  )
}
