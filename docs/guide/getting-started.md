# Getting started

You need Node 24 or later.

## Install

::: code-group

```bash [npm]
npm install --save-dev deckle-tokens
```

```bash [pnpm]
pnpm add --save-dev deckle-tokens
```

```bash [yarn]
yarn add --dev deckle-tokens
```

:::

## Start from the starter

```bash
npx deckle init
```

This adds:

```
deckle.config.ts
tokens/
  tokens.resolver.json
  base/        color, size, font, effect
  semantic/    color, type, shape
  component/   button, card
  contexts/    dark
```

The starter has about a hundred tokens, light and dark modes, a themeable accent colour, heading font and control radius, four type roles, and contrast pairs that pass in both modes.

::: tip
Already have DTCG token files? Skip `init`, write a `deckle.config.ts` that points at your resolver, and see [Adopting deckle](./adopting).
:::

## Build

```bash
npx deckle build
```

```
Built 113 tokens in 30ms
```

`dist/` now holds:

| File          | Use                                                               |
| ------------- | ----------------------------------------------------------------- |
| `tokens.css`  | Every token as a CSS variable, plus theme and context blocks      |
| `media.css`   | `@custom-media` names for media queries                           |
| `tokens.js`   | `names`, `values`, `themeable`, `contexts`, `media` and `token()` |
| `tokens.d.ts` | Types: `TokenPath`, `TokenVar`, `ThemeableVar`, `MediaName`       |
| `tokens.json` | The manifest: every token with its tier, value and Paper type     |

Add `dist` to `.gitignore` and build in your `postinstall` or `prebuild` script, or commit it if other packages read it without building.

Use `--watch` while you work:

```bash
npx deckle build --watch
```

## Use the tokens

```css
@import "./dist/tokens.css";

.card {
	background: var(--card-background);
	border-radius: var(--card-radius);
	box-shadow: var(--card-shadow);
	padding: var(--card-padding);
}

.card h2 {
	font: var(--type-heading);
	letter-spacing: var(--type-heading-tracking);
}
```

Switch mode on any element, and theme a part of the page:

```html
<html data-mode="dark">
	<article data-theme style="--color-accent: #c2410c">…</article>
</html>
```

From TypeScript:

```ts
import { token, type ThemeableVar } from './dist/tokens.js';

element.style.setProperty('--color-accent' satisfies ThemeableVar, '#c2410c');
element.style.color = token('color.text.muted');
```

## Connect Paper

1. Open the Paper desktop app and the file you want to sync.
2. Copy the file id into `paper.file` in `deckle.config.ts`.
3. See what differs:

```bash
npx deckle paper status
```

4. Send the code’s tokens to Paper:

```bash
npx deckle paper push
```

Read [Syncing with Paper](./paper-sync) before your first push to a file that already has tokens.

## Add the checks

- [Lint your CSS](./lint-and-postcss) so it only uses tokens.
- [Check contrast](./contrast) in every mode, at build time or in your tests.
