/**
 * The CSS a theme state exports, and the message that shows it in a
 * `/theme-preview/` iframe. The configurator's preview and the sample in the
 * "Import theme from website" dialog both go through here.
 */
import type { ThemeState } from './model.ts'
import { renderShipped, renderTheme, renderTunable } from './generate.ts'
import { templates as t, SHIPPED_THEMES, seedsFor, templatesFor } from './sources.ts'

/** The shipped file a base starts from; empty for Default. */
export const shippedCss = (state: ThemeState) => (state.base === 'default' ? '' : SHIPPED_THEMES[state.base])

/**
 * Default writes only what differs from Anta. A shipped base writes its whole
 * theme file, re-derived for the dials; unchanged, that is the file as shipped.
 */
export function exportedCss(state: ThemeState): string {
  const shipped = shippedCss(state)
  return state.base === 'default'
    ? renderTheme(t, state)
    : state.base === 'antera'
      ? renderTunable(t, templatesFor(state.base), state, shipped, seedsFor(state.base))
      : renderShipped(t, state, shipped, seedsFor(state.base))
}

/**
 * The preview loads the shipped theme itself; the custom CSS replaces it when
 * edited. Antera is not a published file, so the preview always gets its CSS.
 */
export function previewCss(state: ThemeState, exported = exportedCss(state)): string {
  return exported !== shippedCss(state) || state.base === 'antera' ? exported : ''
}

export const previewTheme = (state: ThemeState) => (state.base === 'default' ? 'none' : state.base)
