# Principles

Anta is a design system for web apps. These principles decide what Anta
includes and what it leaves to your application.

## Powerful components

Anta components ship with their behavior and a default style, so they work
without configuration.

- [Virtual scroll](./packages/virtual-scroll.md) shows lists of any length, follows a
  growing list, and marks rows on the scrollbar.
- [Plot](./packages/plot.md) draws on canvas and supports tooltips, selection, zoom, and pan.
- The [faceted filter](./components/select-faceted.md) filters a result set by several
  categories.
- [Capture](./components/capture.md) gives custom tables and plots wheel, pan, and pointer
  input.

Components render semantic HTML styled with plain CSS, with no CSS-in-JS
runtime and few wrapper elements. Web components never mutate their own
attributes, so a renderer finds each element as it wrote it. State that an
element computes reaches CSS through `:state()` selectors.

## Customization

The look of a product belongs to its designer. Anta defines behavior, keyboard
interaction, and accessibility semantics. Color, typography, shape, and density
stay open.

- Anta works without a theme. A theme is one optional stylesheet.
- Six [color seeds](./theming.md#color-seeds) recolor Anta's components.
- Anta's styles sit in cascade layers, so regular application CSS overrides
  them without `!important`.
- Color and typography use shared tokens. Shape and spacing belong to each
  component, and each component page documents the supported selectors and
  parts in its Styling section.

The package includes two example themes, Antune and Antithesis. See
[Theming](./theming.md) for their licenses and for the tokens a theme can set.

Anta is built on web components. Typed JSX wrappers add React and Preact
support, and the same components work in server-rendered and plain HTML. A
renderer can run in a worker; see
[server and worker rendering](./install-config.md#server-and-worker-rendering).

Anta requires Chrome or Edge 135, Safari 17.4, or Firefox 136, or later, and
ships no baseline polyfills. Check [browser support](./install-config.md#browser-support)
before you adopt Anta for people on older browsers.

## AI enablement

Anta's documentation is written for AI agents as well as for people.

- The npm package includes Markdown documentation that matches the installed
  version. [AI setup](./install-config.md#ai-setup) shows the instruction to add to your
  agent configuration.
- The [web documentation index](/llms.txt) lists every page for tools without
  local file access.
- TypeScript declarations type every wrapper's props and events, so an agent can
  check its code against the installed API.

## Correctness

Anta components behave the same way across interactions, component states, and
edge cases. Interactive components support keyboard navigation, visible focus,
and screen readers through native elements and ARIA semantics. The
[accessibility](./accessibility.md) page checks the contrast of the active theme's
text and background tokens.

Button, Input, Select, Dialog, Plot, and other controls run in a property-based
test campaign. It uses two open-source testing tools from
[Antithesis](https://antithesis.com/).

- [Hegel](https://hegel.dev/) generates the application state. It mounts and
  unmounts components and changes their props.
- [Bombadil](https://bombadil.bot/) acts on the page with clicks, typing,
  scrolling, keyboard actions, and drags.

Properties beside each component check state agreement with the application,
disabled behavior, transitions, and preservation of state across unrelated
actions. A passing campaign reports no violated property in the sequences it
explored. It does not prove that every property was exercised.

The [fixture guide](https://github.com/antithesishq/anta/blob/main/fixtures/README.md)
lists the components, the props that vary, and the commands.
