/** The theme controls. */
import { useState } from 'preact/hooks'
import { Button, Select, Tabs } from '@antadesign/anta'
import ColorPicker from '../ColorPicker'
import { FONTS, type Base, type FontId, type Level, type ThemeState } from './model.ts'
import { Field, Seg, type Update } from './controls.tsx'
import { seedsFor } from './sources.ts'
import { effectiveSeeds, harmonizedStatus } from './generate.ts'
import styles from './ThemeConfigurator.module.css'

export const BASES: { id: Base; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'antune', label: 'Antune' },
  { id: 'antithesis', label: 'Antithesis' },
]
const STATUS = ['info', 'success', 'warning', 'critical'] as const
/**
 * The docs site's reference typeface for each theme. Published themes load no
 * fonts, so the preview shows these but an exported theme does not carry them.
 */
const SITE_FONT: Record<Base, string> = { default: 'Default', antune: 'Antune font', antithesis: 'Antithesis font' }

function Section({ title, children }: { title: string; children: any }) {
  return (
    <section className={styles.section} aria-label={title}>
      <h3 className={styles.sectionHeader}>{title}</h3>
      <div className={styles.form}>{children}</div>
    </section>
  )
}

export default function RailTheme({ state, update, onBase, pickerRev }: {
  state: ThemeState
  update: Update
  /** Switch base: its own colors replace the current ones. */
  onBase: (base: Base) => void
  /** Changes when seeds change from outside the pickers, so they remount with the new value. */
  pickerRev: number
}) {
  const [statusOpen, setStatusOpen] = useState(false)
  const shipped = state.base !== 'default'
  const baseLabel = BASES.find((b) => b.id === state.base)!.label
  const [statusRev, setStatusRev] = useState(0)
  const own = seedsFor(state.base)
  const inUse = effectiveSeeds(state, own)
  const isStatus = (tone: string): tone is (typeof STATUS)[number] => (STATUS as readonly string[]).includes(tone)
  /** A status color following the brand. */
  const following = (tone: (typeof STATUS)[number], brand: string) => harmonizedStatus(own[tone], brand, own.brand)
  /** Pickers show the color in use: a status color may be following the brand. */
  const pickerValue = (tone: keyof ThemeState['seeds']) => (tone === 'neutral' ? state.seeds.neutral : inUse[tone])
  /**
   * Pickers read their value at mount: status pickers remount when the brand
   * changes (they may follow it) or after Reset. The key ignores the status
   * mode, so the first edit, which switches to custom, does not remount mid-drag.
   */
  const pickerKey = (tone: keyof ThemeState['seeds']) =>
    isStatus(tone) ? `${tone}:${pickerRev}:${statusRev}:${state.seeds.brand}` : `${tone}:${pickerRev}`

  const setSeed = (tone: keyof ThemeState['seeds'], hex: string) => update((s) => {
    // The first status edit overrides all four, starting from the colors following the brand.
    if (isStatus(tone) && s.status === 'brand') {
      const seeds = { ...s.seeds, ...Object.fromEntries(STATUS.map((x) => [x, following(x, s.seeds.brand)])) }
      return { ...s, status: 'custom', seeds: { ...seeds, [tone]: hex } }
    }
    return { ...s, seeds: { ...s.seeds, [tone]: hex } }
  })
  /** Custom status colors that differ from the ones following the brand. */
  const statusOverridden = state.status === 'custom' && STATUS.some((tone) => state.seeds[tone] !== following(tone, state.seeds.brand))
  /** Drops the status overrides: back to following the brand. */
  const resetStatus = () => {
    update((s) => ({ ...s, status: 'brand', seeds: { ...s.seeds, ...Object.fromEntries(STATUS.map((tone) => [tone, own[tone]])) } }))
    setStatusRev((r) => r + 1)
  }

  /**
   * The site's shared color picker: a field that opens
   * the pad and HEX/RGB/HSL/OKLCH entry. It reads `value` only at mount, so
   * `pickerRev` remounts it after outside changes such as Reset.
   */
  const picker = (tone: keyof ThemeState['seeds'], label: string) => (
    <Field key={tone} label={label}>
      <ColorPicker key={pickerKey(tone)} size="medium" layout="bare" label={label} value={pickerValue(tone)} onChange={(hex: string) => setSeed(tone, hex.slice(0, 7))} />
    </Field>
  )

  return (
    <div className={styles.panelBody}>
      <Section title="Theme">
        <div className={`${styles.fullRow} ${styles.themeTabs}`}>
          <Tabs fill label="Start from" value={state.base}
            options={BASES.map((b) => ({ value: b.id, label: b.label }))}
            onStateChange={(_e: unknown, d: { next: string | null }) => d.next && d.next !== state.base && onBase(d.next as Base)} />
        </div>
        {shipped && <p className={styles.hint}>{baseLabel} sets its colors by hand. Color changes turn and scale its hues and keep its lightness steps.</p>}
      </Section>

      <Section title="Color">
        {picker('brand', 'Brand')}
        <Seg label="Neutral" options={['Grey', 'Tinted', 'Custom']}
          value={['grey', 'tinted', 'custom'].indexOf(state.neutral)}
          onChange={(i) => update((s) => ({ ...s, neutral: (['grey', 'tinted', 'custom'] as const)[i] }))} />
        {state.neutral === 'custom' && picker('neutral', 'Neutral')}
        <Field label="Status" action={statusOpen
          // While editing, Done is the way out, so it is the prominent action.
          ? <Button tone="brand" priority="primary" size="small" onClick={() => setStatusOpen(false)}>Done</Button>
          : <Button priority="quaternary" size="small" paddingless onClick={() => setStatusOpen(true)}>Edit</Button>}>
          {/* The colors in use. Hidden while editing: the pickers below show the same colors. */}
          {!statusOpen && <span className={styles.swatches}>{STATUS.map((tone) => <span key={tone} className={styles.swatch} title={tone} style={{ background: inUse[tone] }} />)}</span>}
        </Field>
        {statusOpen && STATUS.map((tone) => picker(tone, tone[0].toUpperCase() + tone.slice(1)))}
        {statusOpen && statusOverridden && (
          <Button priority="quaternary" paddingless className={styles.textAction} onClick={resetStatus}>Reset</Button>
        )}
      </Section>

      <Section title="Type">
        <Field label="Font">
          <Select aria-label="Font" value={state.type.font}
            options={FONTS.map((f) => ({ value: f.id, label: f.id === 'default' && shipped ? SITE_FONT[state.base] : f.label }))}
            onValueChange={(v: FontId | null) => v && update((s) => ({ ...s, type: { ...s.type, font: v } }))} />
        </Field>
        {shipped && state.type.font === 'default' && <p className={styles.hint}>Shown in this preview only. To use it, load the font in your app.</p>}
        <Seg label="Titles" options={['Sans', 'Serif']} value={state.type.titles === 'serif' ? 1 : 0}
          onChange={(i) => update((s) => ({ ...s, type: { ...s.type, titles: i ? 'serif' : 'sans' } }))} />
        <Seg label="Text size" options={['Small', 'Regular', 'Large']} value={state.type.size}
          onChange={(i) => update((s) => ({ ...s, type: { ...s.type, size: i as Level } }))} />
      </Section>

      <Section title="Shape">
        <Seg label="Corners" options={['Square', 'Soft', 'Round']} value={state.corners}
          onChange={(i) => update((s) => ({ ...s, corners: i as Level }))} />
      </Section>

    </div>
  )
}
