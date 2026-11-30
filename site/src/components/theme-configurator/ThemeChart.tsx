/**
 * Charts for the preview screens, drawn with `@antadesign/plot`. Plot paints on
 * a canvas, which cannot read CSS variables, so the theme's colors are read
 * from the page (`readPalette`) and passed in, as an app using Anta would do.
 * The chart redraws when the palette changes.
 */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { PlotArgs } from '@antadesign/plot'

export interface Palette {
  /** The brand's solid fill, as a primary brand Button shows it. */
  brand: string
  /** Two lighter brand steps, for secondary series. */
  brandSoft: string
  brandFaint: string
  /** Axis text, grid lines, and a quiet reference line. */
  text: string
  grid: string
  muted: string
}

const FALLBACK: Palette = { brand: '#5f4bc3', brandSoft: '#a79be0', brandFaint: '#dcd7f3', text: '#635b65', grid: '#e6e3e7', muted: '#9f99a1' }

// The current palette and screen zoom, shared by every chart on the page.
let current: Palette = FALLBACK
let scale = 1
const listeners = new Set<(p: Palette) => void>()
const scaleListeners = new Set<(z: number) => void>()

/** The zoom the screens are shown at. Charts draw at their on-screen size (see Chart). */
export function setChartScale(z: number) {
  if (z === scale) return
  scale = z
  for (const notify of scaleListeners) notify(z)
}

function useScale(): number {
  const [z, setZ] = useState(scale)
  useEffect(() => {
    scaleListeners.add(setZ)
    setZ(scale)
    return () => { scaleListeners.delete(setZ) }
  }, [])
  return z
}
const same = (a: Palette, b: Palette) => Object.values(a).join() === Object.values(b).join()

/** Re-reads the theme's colors and redraws the charts when they changed. */
export function refreshPalette() {
  const next = readPalette()
  if (same(current, next)) return
  current = next
  for (const notify of listeners) notify(next)
}

function usePalette(): Palette {
  const [palette, setPalette] = useState(current)
  useEffect(() => {
    listeners.add(setPalette)
    setPalette(current)
    return () => { listeners.delete(setPalette) }
  }, [])
  return palette
}

/** The theme's colors as the browser resolves them right now, in the current mode. */
export function readPalette(): Palette {
  const holder = document.createElement('div')
  holder.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;inset:0 auto auto 0'
  holder.innerHTML = '<a-button tone="brand" priority="primary"></a-button><i></i>'
  document.body.appendChild(holder)
  const [button, probe] = holder.children as unknown as [HTMLElement, HTMLElement]
  const token = (name: string) => {
    probe.style.color = `var(${name})`
    return getComputedStyle(probe).color
  }
  const palette: Palette = {
    brand: getComputedStyle(button).backgroundColor,
    brandSoft: token('--border-1-brand'),
    brandFaint: token('--border-3-brand'),
    text: token('--text-3'),
    grid: token('--border-5'),
    muted: token('--text-4'),
  }
  holder.remove()
  return palette
}

const APlot = 'a-plot' as any

/**
 * Plot measures itself in on-screen pixels, so inside a CSS-zoomed screen it
 * would draw at the wrong width. The chart therefore sits in a box that undoes
 * the zoom and is sized to the on-screen size, and draws at that size.
 */
export function Chart({ args, label, height }: { args: (palette: Palette, height: number, scale: number) => PlotArgs<Node>; label: string; height: number }) {
  const palette = usePalette()
  const z = useScale()
  const host = useRef<any>(null)
  const shown = Math.round(height * z)
  const key = `${Object.values(palette).join('|')}|${shown}`

  useEffect(() => {
    let cancelled = false
    // The element registers itself; it must load in the browser only.
    import('@antadesign/plot/elements/a-plot').then(() => {
      if (!cancelled && host.current) host.current.plotArgs = args(palette, shown, z)
    })
    return () => { cancelled = true }
  }, [key])

  return (
    <div style={{ height: `${height}px` }}>
      {/* Percentages already resolve in the unzoomed box's own pixels. */}
      <div style={{ zoom: 1 / z, width: '100%', height: `${shown}px` }}>
        <APlot ref={host} aria-label={label} style={{ display: 'block', width: '100%', height: `${shown}px` }} />
      </div>
    </div>
  )
}

export function Legend({ items }: { items: [label: string, color: keyof Palette][] }) {
  const palette = usePalette()
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: 'var(--font-size-small)', color: 'var(--text-3)' }}>
      {items.map(([label, color]) => (
        <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: palette[color] }} />{label}
        </span>
      ))}
    </div>
  )
}
