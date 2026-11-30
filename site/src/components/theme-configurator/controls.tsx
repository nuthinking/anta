/**
 * Small controls shared by the configurator's panel. Every row puts its label
 * above a full-width control.
 */
import { Tabs } from '@antadesign/anta'
import type { ThemeState } from './model.ts'
import styles from './ThemeConfigurator.module.css'

export type Update = (fn: (s: ThemeState) => ThemeState) => void

/** One form row: a label above its control. `action` sits at the end of the label's line. */
export function Field({ label, children, edited, action }: { label: string; children: any; edited?: boolean; action?: any }) {
  return (
    <div className={styles.field}>
      <div className={styles.fieldHead}>
        <span className={edited ? `${styles.fieldLabel} ${styles.edited}` : styles.fieldLabel}>{label}</span>
        {action}
      </div>
      {/* A row can be a label and action only, such as Status while its pickers are open. */}
      {children ? <div className={styles.fieldControl}>{children}</div> : null}
    </div>
  )
}

/**
 * A segmented choice. `value` is an option index, or null when the current
 * CSS matches no option.
 */
export function Seg({ label, options, value, onChange, disabled }: {
  label: string
  options: readonly string[]
  value: number | null
  onChange: (index: number) => void
  disabled?: boolean
}) {
  return (
    <Field label={label}>
      <Tabs
        fill
        label={label}
        disabled={disabled}
        value={value === null ? '' : String(value)}
        options={options.map((o, i) => ({ value: String(i), label: o }))}
        onStateChange={(_e: unknown, d: { next: string | null }) => {
          if (d.next !== null && d.next !== '') onChange(Number(d.next))
        }}
      />
    </Field>
  )
}
