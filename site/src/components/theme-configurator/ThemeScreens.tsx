/**
 * The theme configurator's preview, rendered inside `/theme-preview/`. Three
 * app screens show the theme in context, or a catalog shows every component;
 * a state strip shows the open
 * family's component in every state. The parent page drives it with
 * `anta-theme-preview` messages.
 */
import { useEffect, useState } from 'preact/hooks'
import {
  Breadcrumbs, Button, Card, Checkbox, Expander, Icon, Input, InputDate, InputTime, RadioGroup, Select, Slider, Switch, Tabs, Tag, Text, Title,
} from '@antadesign/anta'
import { bar, line, type PlotArgs } from '@antadesign/plot'
import '@antadesign/plot/plot.css'
import { MIN_WIDTH, layout } from './layout.ts'
import Catalog from './ThemeCatalog.tsx'
import { Chart, Legend, refreshPalette, setChartScale, type Palette } from './ThemeChart.tsx'
import styles from './ThemeScreens.module.css'

type View = 'grid' | 'list' | 'sample'
// Antera has no published file: its CSS arrives with the message, over the empty default.
const THEMES: Record<string, string> = { none: '/themes/default.css', antune: '/themes/antune.css', antera: '/themes/default.css', antithesis: '/themes/antithesis.css' }
/** Themes that borrow another theme's site fonts. */
const FONTS_OF: Record<string, string> = { antera: 'antune' }
/** A screen's content area. `active` names the page it stands for. */
function Shell({ children }: { active?: string; children: any }) {
  return <main className={styles.main}>{children}</main>
}

const CORE_HOURS = [
  { day: 'Thu', runs: 66, debug: 3, analysis: 5 },
  { day: 'Fri', runs: 41, debug: 5, analysis: 0 },
  { day: 'Sat', runs: 53, debug: 0, analysis: 5 },
  { day: 'Sun', runs: 41, debug: 0, analysis: 0 },
  { day: 'Mon', runs: 28, debug: 15, analysis: 5 },
  { day: 'Tue', runs: 46, debug: 0, analysis: 0 },
  { day: 'Wed', runs: 34, debug: 5, analysis: 2 },
]
const PASS_RATE = Array.from({ length: 30 }, (_, i) => ({ x: i + 1, rate: 91 + 4 * Math.sin(i / 4) + 2.2 * Math.cos(i * 1.3) + i * 0.08 }))
const CHART_HEIGHT = 150

/**
 * Plot adapts a single color value for dark mode by itself. The palette is
 * already the theme's color for the current mode, so pass it for both.
 */
const exact = (color: string) => ({ light: color, dark: color })

// Text and margins scale with the screen, since the chart itself draws outside its zoom.
const chartBase = (p: Palette, height: number, z: number) => ({
  height,
  // Plot's tick marks and label gaps keep a fixed size, so the margins keep a fixed part too.
  margin: { top: 6, right: 6, bottom: 14 * z + 8, left: 20 * z + 10 },
  font: { size: 11 * z, color: exact(p.text) },
  background: exact('transparent'),
  chrome_color: exact(p.grid),
  grid: { x: false, y: true },
  border: false,
  zoom_pan: false,
})

const coreHours = (p: Palette, height: number, z: number): PlotArgs<Node> => ({
  ...chartBase(p, height, z),
  series: [bar({
    data: CORE_HOURS,
    x: 'day',
    y: ['runs', 'debug', 'analysis'],
    color: [exact(p.brand), exact(p.brandSoft), exact(p.brandFaint)],
    inset: 6 * z,
    tooltip: ({ label, y }) => document.createTextNode(`${label}: ${y} core hours`),
  })],
  axis: { x: { label: '' }, y: { min: 0, max: 80, label: '' } },
})

const passRate = (p: Palette, height: number, z: number): PlotArgs<Node> => ({
  ...chartBase(p, height, z),
  series: [
    line({ data: PASS_RATE.map((d) => ({ x: d.x, target: 95 })), y: 'target', color: exact(p.muted), width: 1, dash: [4 * z, 4 * z] }),
    line({ data: PASS_RATE, y: 'rate', color: exact(p.brand), width: 2 * z, tooltip: ({ y }) => document.createTextNode(`${Number(y).toFixed(1)}% passed`) }),
  ],
  axis: { x: { min: 1, max: 30, label: '' }, y: { min: 80, max: 100, label: '' } },
})

/** `compact` is the dialog sample: filters in place of the charts, and a row for every status tone. */
function Dashboard({ compact = false }: { compact?: boolean }) {
  const stats = [
    ['Passing runs', '1,284', 'success', '+12%'],
    ['Failures', '37', 'critical', '−4%'],
    ['Core hours', '324.6', 'neutral', 'This week'],
  ] as const
  const recent = [
    ['Checkout resilience', '#1842 · main', '1h 22m', 'info', 'Running'],
    ['Payment recovery', '#1841 · main', '2h 04m', 'success', 'Passed'],
    ['Inventory consistency', '#1840 · release', '48m', 'critical', 'Failed'],
    ...(compact ? [['Ledger replay', '#1839 · main', '36m', 'warning', 'Flaky']] as const : []),
  ] as const
  return (
    <Shell active="Overview">
      <div className={styles.header}>
        <div><Title level={3}>Overview</Title><Text size="small" priority="tertiary">Checkout service · Last 30 days</Text></div>
        <div className={styles.row}>
          <Button priority="secondary">Compare</Button>
          <Button tone="brand" priority="primary" icon="plus">New run</Button>
        </div>
      </div>
      <div className={styles.stats}>
        {stats.map(([label, value, tone, delta]) => (
          <Card key={label} header={label}>
            <div className={styles.stat}><span className={styles.statValue}>{value}</span><Tag tone={tone}>{delta}</Tag></div>
          </Card>
        ))}
      </div>
      {compact && (
        <div className={styles.filters}>
          <Input size="small" aria-label="Search runs" placeholder="Search runs…" leading={<Icon shape="search" />} />
          <Select size="small" aria-label="Scope" defaultValue="network" options={[{ value: 'network', label: 'Scope: Network' }, { value: 'storage', label: 'Scope: Storage' }]} />
          <Checkbox tone="brand" defaultChecked>Only mine</Checkbox>
        </div>
      )}
      {!compact && <div className={styles.charts}>
        <Card header="Core hours" subtitle="By day, this week">
          <Chart label="Core hours by day, stacked by activity" height={CHART_HEIGHT} args={coreHours} />
          <Legend items={[['Test runs', 'brand'], ['Debugger', 'brandSoft'], ['Analysis', 'brandFaint']]} />
        </Card>
        <Card header="Pass rate" subtitle="Last 30 days, target 95%">
          <Chart label="Pass rate over the last 30 days" height={CHART_HEIGHT} args={passRate} />
          <Legend items={[['Passed', 'brand'], ['Target', 'muted']]} />
        </Card>
      </div>}
      <div className={styles.table}>
        {recent.map(([name, ref, time, tone, status]) => (
          <div key={name} className={styles.tableRow}>
            <div className={styles.grow}><Text>{name}</Text></div>
            <Text size="small" priority="tertiary">{ref}</Text>
            <Text size="small" priority="tertiary">{time}</Text>
            <Tag tone={tone}>{status}</Tag>
          </div>
        ))}
      </div>
    </Shell>
  )
}

const CRUMBS = [{ label: 'Projects', href: '#' }, { label: 'Checkout service', href: '#' }]

function Runs() {
  const runs = [
    ['Checkout resilience', '#1842 · main', 'info', 'Running', 'refresh', '1h 22m'],
    ['Payment recovery', '#1841 · main', 'success', 'Passed', 'circle-check', '2h 04m'],
    ['Inventory consistency', '#1840 · release', 'critical', 'Failed', 'warning-diamond', '48m'],
    ['Session failover', '#1839 · main', 'neutral', 'Queued', 'clock', '—'],
  ] as const
  const count = (n: number) => <Tag size="small">{String(n)}</Tag>
  return (
    <Shell active="Runs">
      <Breadcrumbs aria-label="Location" items={[...CRUMBS, { label: 'Test runs', current: true }] as any} />
      <div className={styles.header}>
        <div><Title level={3}>Recent test runs</Title><Text size="small" priority="tertiary">Checkout service · Last 24 hours</Text></div>
        <div className={styles.row}>
          <Button priority="secondary">Compare</Button>
          <Button tone="brand" priority="primary" icon="plus">New run</Button>
        </div>
      </div>
      <Tabs label="Runs by status" priority="tertiary" defaultValue="all" options={[
        { value: 'all', label: <span className={styles.tabLabel}>All runs {count(4)}</span> },
        { value: 'failed', label: <span className={styles.tabLabel}>Failed {count(1)}</span> },
        { value: 'running', label: <span className={styles.tabLabel}>Running {count(1)}</span> },
      ]} />
      <div className={styles.filters}>
        <Input size="small" aria-label="Search runs" placeholder="Search runs…" leading={<Icon shape="search" />} />
        <Select size="small" aria-label="Scope" defaultValue="network" options={[{ value: 'network', label: 'Scope: Network' }, { value: 'storage', label: 'Scope: Storage' }]} />
        <Button size="small" priority="tertiary" icon="filter-x">Clear all</Button>
      </div>
      <div className={styles.table} role="table" aria-label="Recent test runs">
        <div className={`${styles.runRow} ${styles.runHead}`} role="row">
          <Checkbox aria-label="Select all runs" tone="brand" />
          <Text size="small" priority="tertiary">Run</Text>
          <Text size="small" priority="tertiary">Scope</Text>
          <Text size="small" priority="tertiary">Status</Text>
          <Text size="small" priority="tertiary">Time</Text>
          <span />
        </div>
        {runs.map(([name, ref, tone, status, icon, time], i) => (
          <div key={name} className={i === 0 ? `${styles.runRow} ${styles.selectedRow}` : styles.runRow} role="row">
            <Checkbox aria-label={`Select ${name}`} tone="brand" defaultChecked={i === 0} />
            <div className={styles.grow}><Text>{name}</Text><Text size="small" priority="tertiary">{ref}</Text></div>
            <span><Tag>Network</Tag></span>
            <span><Tag tone={tone} icon={icon}>{status}</Tag></span>
            <Text size="small">{time}</Text>
            <Button size="small" priority="quaternary" icon="external-link" aria-label={`Open ${name}`} />
          </div>
        ))}
      </div>
      <div className={styles.header}>
        <Text size="small" priority="tertiary">Showing 4 of 128 runs</Text>
        <Button size="small" tone="brand" priority="tertiary" iconTrailing="arrow-right">View all runs</Button>
      </div>
    </Shell>
  )
}

function NewRun() {
  return (
    <Shell active="New run">
      <div><Title level={3}>Create a test run</Title><Text size="small" priority="tertiary">Choose what to test and when to start</Text></div>
      <div className={styles.form}>
        <Input label="Run name" defaultValue="Checkout resilience" />
        <Select label="Test launcher" defaultValue="async" options={[{ value: 'async', label: 'Async platform' }, { value: 'sync', label: 'Sync platform' }]} />
        <Input label="Webhook URL" defaultValue="http://hooks.acme" status="critical" hint="Use an https:// address." />
        <RadioGroup label="Run mode" name="theme-screens-mode" orientation="horizontal" defaultValue="scheduled" tone="brand" options={[{ value: 'now', label: 'Run now' }, { value: 'scheduled', label: 'Scheduled' }]} />
        <InputDate label="Start date" defaultValue="2026-09-18" />
        <InputTime label="Time · London" defaultValue="09:30" />
      </div>
      <div className={styles.row}>
        <Checkbox label="Create debugging sessions" defaultChecked tone="brand" />
        <Switch label="Notify me when it finishes" defaultChecked tone="brand" />
      </div>
      <Expander title="Advanced settings" priority="secondary" defaultOpen>
        <Slider label="Maximum run duration" tone="brand" min={0} max={8} step={0.5} defaultValue={2} />
      </Expander>
      <div className={styles.row}>
        <Button tone="brand" priority="primary" iconTrailing="arrow-right">Create run</Button>
        <Button tone="brand" priority="secondary">Save draft</Button>
        <Button priority="tertiary">Cancel</Button>
      </div>
    </Shell>
  )
}

const SCREENS = [['Dashboard', Dashboard], ['Runs', Runs], ['New run', NewRun]] as const

const BUTTON_STATES: Record<string, [string, Record<string, string>][]> = {
  primary: [['Rest', {}], ['Hover', { '--button-bg': 'var(--button-bg-primary-hover)' }], ['Pressed', { '--button-bg': 'var(--button-bg-primary-active)' }]],
  secondary: [['Rest', {}], ['Hover', { '--button-fg': 'var(--button-fg-secondary-hover)', '--button-bg': 'var(--button-bg-secondary-hover)' }], ['Pressed', { '--button-fg': 'var(--button-fg-secondary-hover)', '--button-bg': 'var(--button-bg-secondary-active)' }]],
  tertiary: [['Rest', {}], ['Hover', { '--button-fg': 'var(--button-fg-tertiary-hover)', '--button-bg': 'var(--button-bg-tertiary-hover)' }], ['Pressed', { '--button-fg': 'var(--button-fg-tertiary-hover)', '--button-bg': 'var(--button-bg-tertiary-active)' }]],
}

function ButtonRows({ priorities }: { priorities: string[] }) {
  return (
    <>
      {priorities.map((p) => (
        <div key={p} className={styles.stripRow}>
          <span className={styles.stripLabel}>{p[0].toUpperCase() + p.slice(1)}</span>
          {BUTTON_STATES[p].map(([label, vars]) => <Button key={label} tone="brand" priority={p as any} style={vars as any}>{label}</Button>)}
          <Button tone="brand" priority={p as any} disabled>Disabled</Button>
        </div>
      ))}
    </>
  )
}

const TONES = ['brand', 'info', 'success', 'warning', 'critical'] as const

/** One family's components in every state the preview can show. */
function StateStrip({ family }: { family: string }) {
  const row = (label: string, children: any) => <div className={styles.stripRow}><span className={styles.stripLabel}>{label}</span>{children}</div>
  let body: any
  if (family === 'button') body = <ButtonRows priorities={['primary', 'secondary', 'tertiary']} />
  else if (family === 'all') body = (
    <>
      <ButtonRows priorities={['primary']} />
      {row('Tag', <><Tag tone="brand" priority="primary">Primary</Tag><Tag tone="brand" priority="secondary">Secondary</Tag><Tag tone="brand" priority="tertiary">Tertiary</Tag></>)}
      {row('Switch', <><Switch label="On" defaultChecked tone="brand" /><Switch label="Off" tone="brand" /><Switch label="Disabled" defaultChecked disabled tone="brand" /></>)}
      {row('Checkbox', <><Checkbox label="Checked" defaultChecked tone="brand" /><Checkbox label="Empty" tone="brand" /><Checkbox label="Disabled" defaultChecked disabled tone="brand" /></>)}
    </>
  )
  else if (family === 'tag') body = TONES.map((t) => row(t, <><Tag tone={t} priority="primary">Primary</Tag><Tag tone={t} priority="secondary">Secondary</Tag><Tag tone={t} priority="tertiary">Tertiary</Tag></>))
  else if (family === 'checkbox') body = TONES.map((t) => row(t, <><Checkbox label="Checked" defaultChecked tone={t} /><Checkbox label="Empty" tone={t} /><Checkbox label="Disabled" defaultChecked disabled tone={t} /></>))
  else if (family === 'radio') body = TONES.map((t) => row(t, <RadioGroup name={`strip-${t}`} defaultValue="a" tone={t} options={[{ value: 'a', label: 'Selected' }, { value: 'b', label: 'Option' }]} />))
  else if (family === 'switch') body = TONES.map((t) => row(t, <><Switch label="On" defaultChecked tone={t} /><Switch label="Off" tone={t} /><Switch label="Disabled" defaultChecked disabled tone={t} /></>))
  else if (family === 'surface') body = TONES.map((t) => row(t, <div className={styles.swatches}>
    {[2, 3, 4, 5].map((n) => <i key={`bg${n}`} title={`--bg-${n}-${t}`} style={{ background: `var(--bg-${n}-${t})` }} />)}
    <span />
    {[1, 2, 3, 4, 5].map((n) => <i key={`bd${n}`} title={`--border-${n}-${t}`} style={{ background: `var(--border-${n}-${t})` }} />)}
  </div>))
  else if (family === 'text') body = TONES.map((t) => row(t, <span className={styles.textRamp}>
    {[1, 2, 3, 4, 5].map((n) => <span key={n} style={{ color: `var(--text-${n}-${t})` }}>Text {n}</span>)}
  </span>))
  if (!body) return null
  return (
    <section className={styles.strip} aria-label="Components in every state">
      <Text size="small" priority="tertiary">{family === 'button' || family === 'all' ? 'Rest, hover, pressed and disabled' : 'Every tone'}</Text>
      {body}
    </section>
  )
}

export default function ThemeScreens() {
  const [view, setView] = useState<View>('grid')
  const [family, setFamily] = useState<string | null>(null)
  const [width, setWidth] = useState(MIN_WIDTH + 32)

  useEffect(() => {
    const custom = document.createElement('style')
    custom.id = 'preview-custom'
    document.head.appendChild(custom)
    refreshPalette()
    const onMessage = (event: MessageEvent) => {
      if (event.source !== parent || event.origin !== location.origin || event.data?.type !== 'anta-theme-preview') return
      const { theme, dark, css, view: v, family: f } = event.data
      const href = THEMES[theme]
      if (href) {
        const link = document.querySelector<HTMLLinkElement>('#preview-theme')!
        if (link.getAttribute('href') !== href) link.href = href
        const fonts = document.querySelector<HTMLLinkElement>('#preview-fonts')!
        const fontsHref = theme === 'none' ? THEMES.none : `/themes/fonts-${FONTS_OF[theme] ?? theme}.css`
        if (fonts.getAttribute('href') !== fontsHref) fonts.href = fontsHref
      }
      document.documentElement.classList.toggle('dark', dark === true)
      if (typeof css === 'string' && custom.textContent !== css) custom.textContent = css
      if (v === 'grid' || v === 'list' || v === 'sample') setView(v)
      setFamily(typeof f === 'string' ? f : null)
      // Charts take their colors as values: re-read them once the new theme has applied.
      // A theme stylesheet loads asynchronously, so read again after it has had time to.
      for (const delay of [0, 200, 800]) setTimeout(refreshPalette, delay)
    }
    // The parent sizes the iframe to one layout's exact width. innerWidth
    // includes any scrollbar, so a scrollbar cannot drop the layout a step.
    const onResize = () => setWidth(window.innerWidth)
    onResize()
    window.addEventListener('message', onMessage)
    window.addEventListener('resize', onResize)
    parent.postMessage({ type: 'anta-theme-preview-ready' }, location.origin)
    return () => {
      window.removeEventListener('message', onMessage)
      window.removeEventListener('resize', onResize)
      custom.remove()
    }
  }, [])

  // The sample view swaps the page element, so the observer follows the view.
  useEffect(() => {
    // Report the content height so the parent sizes the iframe and nothing scrolls inside it.
    // Measure the page element: the document's scrollHeight never drops below the
    // iframe's current height, so it could only ever grow.
    const page = document.querySelector<HTMLElement>('[data-preview-page]')!
    const sizer = new ResizeObserver(() => {
      parent.postMessage({ type: 'anta-theme-preview-size', view, height: Math.ceil(page.getBoundingClientRect().height) }, location.origin)
    })
    sizer.observe(page)
    return () => sizer.disconnect()
  }, [view === 'sample'])

  const { zoom } = layout(width)
  // Below its minimum width a screen keeps that width and is zoomed out to fit.
  const sized = zoom < 1 ? { zoom, width: `${MIN_WIDTH}px` } : undefined
  useEffect(() => setChartScale(zoom), [zoom])

  // The dialog sample: one compact screen, zoomed out to the width it is given.
  if (view === 'sample') {
    const fit = Math.min(1, width / MIN_WIDTH)
    return (
      <div className={styles.samplePage} data-preview-page>
        <div style={fit < 1 ? { zoom: fit, width: `${MIN_WIDTH}px` } : undefined}><Dashboard compact /></div>
      </div>
    )
  }

  return (
    <div className={styles.page} data-preview-page>
      {family && <StateStrip family={family} />}
      <div className={styles.screens}>
        {/* The list view is the catalog: every component in its variations. */}
        {view === 'list' && (
          <figure className={styles.figure}>
            <figcaption className={styles.caption}>All components</figcaption>
            <div className={styles.screen} style={sized}><Catalog /></div>
          </figure>
        )}
        {view === 'grid' && SCREENS.map(([label, Screen]) => (
          <figure key={label} className={styles.figure}>
            <figcaption className={styles.caption}>{label}</figcaption>
            <div className={styles.screen} style={sized}><Screen /></div>
          </figure>
        ))}
      </div>
    </div>
  )
}
