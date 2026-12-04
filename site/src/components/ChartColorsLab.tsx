import { useEffect, useMemo, useState } from 'preact/hooks'
import { Select, Slider, Tabs, Text, Title } from '@antadesign/anta'
import { Plot, bar, line, scatter, type PlotArgs } from '@antadesign/plot'
import ColorPicker from './ColorPicker'
import { BASE_PALETTES, chartPalette, closestPair, lowestContrast } from './chart-colors'
import styles from './ChartColorsLab.module.css'

type Theme = 'light' | 'dark'
const BACKGROUND: Record<Theme, string> = { light: '#ffffff', dark: '#16141a' }
const GRID: Record<Theme, string> = { light: '#e6e4e8', dark: '#34313a' }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug']
const NAMES = ['Search', 'Feed', 'Checkout', 'Profile', 'Upload', 'Billing', 'Auth', 'Export', 'Inbox', 'Reports', 'Admin', 'Sync', 'Alerts', 'Media', 'Notes', 'Tasks']
const MAX_SERIES = NAMES.length

/** Repeatable pseudo-random numbers, so the example data is the same on every render. */
function sequence(seed: number) {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

const random = sequence(7)
const SERIES = NAMES.map(() => {
  const level = 15 + 70 * random()
  const swing = 5 + 10 * random()
  const phase = random() * 6
  const center = [12 + 76 * random(), 12 + 76 * random()]
  return {
    trend: Array.from({ length: 25 }, (_, x) => ({ x, y: Math.min(97, Math.max(3, level + swing * Math.sin(x / 3.2 + phase) + (random() - 0.5) * 5)) })),
    monthly: MONTHS.map(() => 4 + 10 * random()),
    total: 25 + 70 * random(),
    points: Array.from({ length: 10 }, () => ({ x: center[0] + (random() - 0.5) * 18, y: center[1] + (random() - 0.5) * 18 })),
  }
})

/* Colors go to Plot as light and dark pairs. A plain string would make Plot
   invert its canvas in dark mode and change every series color. */
const SHARED: Partial<PlotArgs> = {
  height: 260,
  margin: { top: 8, right: 10, bottom: 22, left: 32 },
  background: BACKGROUND,
  chrome_color: GRID,
  border: false,
  zoom_pan: false,
}

export default function ChartColorsLab() {
  const [brand, setBrand] = useState('#5f4bc3')
  const [saturation, setSaturation] = useState(50)
  const [lightness, setLightness] = useState(50)
  const [count, setCount] = useState(8)
  const [baseId, setBaseId] = useState(BASE_PALETTES[0].id)
  const base = BASE_PALETTES.find(palette => palette.id === baseId) ?? BASE_PALETTES[0]
  const [theme, setTheme] = useState<Theme>('light')

  useEffect(() => {
    setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const background = BACKGROUND[theme]
  const palettes = useMemo(() => {
    const build = (surface: string) => chartPalette(brand, { saturation: saturation / 100, lightness: lightness / 100, background: surface, base: base.colors, count: MAX_SERIES })
    return { light: build(BACKGROUND.light), dark: build(BACKGROUND.dark) }
  }, [brand, saturation, lightness, base])
  const palette = palettes[theme]
  const colors = palette.colors.slice(0, count)
  const pairs = colors.map((_, i) => ({ light: palettes.light.colors[i], dark: palettes.dark.colors[i] }))
  const names = NAMES.slice(0, count)

  const charts = useMemo(() => {
    const base = SHARED
    const lines: PlotArgs = {
      ...base,
      series: pairs.map((color, i) => line({ data: SERIES[i].trend, color, width: 2, tooltip: ({ y }) => `${names[i]}: ${Math.round(Number(y))}` })),
      axis: { x: { min: 0, max: 24, label: '' }, y: { min: 0, max: 100, label: '' } },
      grid: { x: false, y: true },
    }
    const stacked: PlotArgs = {
      ...base,
      series: [bar({
        data: MONTHS.map((month, m) => ({ month, ...Object.fromEntries(names.map((name, i) => [name, Math.round(SERIES[i].monthly[m])])) })),
        x: 'month',
        y: names,
        color: pairs,
        inset: 6,
        tooltip: ({ label, y }) => `${label}: ${y}`,
      })],
      axis: { x: { label: '' }, y: { min: 0, label: '' } },
      grid: { x: false, y: true },
    }
    const bars: PlotArgs = {
      ...base,
      series: [bar({
        data: names.map((name, i) => ({ name, total: Math.round(SERIES[i].total) })),
        x: 'name',
        y: 'total',
        color: (_row, i) => pairs[i],
        border_radius: 4,
        inset: 4,
        tooltip: ({ x, y }) => `${x}: ${y}`,
      })],
      axis: { x: { label: '' }, y: { min: 0, max: 100, label: '' } },
      grid: { x: false, y: true },
    }
    const points: PlotArgs = {
      ...base,
      series: pairs.map((color, i) => scatter({ data: SERIES[i].points, color, size: 9, stroke: { color: BACKGROUND, width: 1.5 }, tooltip: () => names[i] })),
      axis: { x: { min: 0, max: 100, label: '' }, y: { min: 0, max: 100, label: '' } },
      grid: { x: true, y: true },
    }
    return { lines, stacked, bars, points }
  }, [JSON.stringify(pairs)])

  const percent = (set: (value: number) => void) => (_event: unknown, { value }: { value: number }) => set(value)

  return (
    <div className={styles.lab}>
      <Title level={1}>Chart colors</Title>
      <Text priority="secondary">
        Series colors built from the brand color: a base palette is adapted toward the brand, the closest color is replaced by the brand, and the palette starts from that position. Past the base palette's length the colors repeat at half strength.
      </Text>

      <div className={styles.controls}>
        <div className={styles.brand}><ColorPicker label="Brand" layout="stacked" size="medium" swatches value={brand} onChange={setBrand} defaultMode="oklch" /></div>
        <Select
          className={styles.palette}
          label="Palette"
          value={baseId}
          options={BASE_PALETTES.map(palette => ({ value: palette.id, label: palette.name }))}
          onValueChange={(value: string | null) => value && setBaseId(value)}
          renderOption={(option) => {
            const colors = BASE_PALETTES.find(palette => palette.id === option.value)?.colors ?? []
            return (
              <span className={styles.option}>
                {option.label}
                <span className={styles.strip}>{colors.map(color => <span key={color} style={{ background: color }} />)}</span>
              </span>
            )
          }}
        />
        <Slider className={styles.slider} label="Saturation" min={0} max={100} value={saturation} onValueChange={percent(setSaturation)} />
        <Slider className={styles.slider} label="Lightness" min={0} max={100} value={lightness} onValueChange={percent(setLightness)} />
        <Slider className={styles.slider} label="Series" min={1} max={MAX_SERIES} value={count} onValueChange={percent(setCount)} />
        <Tabs
          label="Theme"
          size="small"
          value={theme}
          options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
          onStateChange={(_event: unknown, { next }: { next: string | null }) => next && setTheme(next as Theme)}
        />
      </div>

      <section className={styles.surface} style={{ background }}>
        <p className={styles.caption}>{base.name}. The outlined color is the closest to the brand.</p>
        <div className={styles.row}>
          {base.colors.map((color, i) => (
            <span key={color} className={i === palette.replaced ? styles.closest : styles.base} style={{ background: color }} />
          ))}
        </div>
        <p className={styles.caption}>Result{palette.brandAdjusted ? '. The brand was moved in lightness to stay visible on this background.' : ''}</p>
        <div className={styles.result} style={{ gridTemplateColumns: `repeat(${base.colors.length}, minmax(0, 1fr))` }}>
          {palette.colors.map((color, i) => (
            <span key={i} className={i < count ? styles.swatch : styles.unused} style={{ background: color }}>
              <code>{color}</code>
            </span>
          ))}
        </div>
        <dl className={styles.stats}>
          <div><dt>Closest pair</dt><dd>{count > 1 ? closestPair(colors).toFixed(1) : '–'}</dd></div>
          <div><dt>Lowest contrast with the background</dt><dd>{lowestContrast(colors, background).toFixed(1)}:1</dd></div>
        </dl>
      </section>

      <div className={styles.charts}>
        {([['Lines', charts.lines], ['Stacked bars', charts.stacked], ['Bars', charts.bars], ['Scatter', charts.points]] as const).map(([title, args]) => (
          <section key={title} className={styles.chart} style={{ background }}>
            <Title level={4}>{title}</Title>
            <Plot plotArgs={args} />
          </section>
        ))}
      </div>

      <ul className={styles.legend}>
        {names.map((name, i) => (
          <li key={name}><span style={{ background: colors[i] }} />{name}</li>
        ))}
      </ul>
    </div>
  )
}
