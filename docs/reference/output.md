# Output files

`deckle build` writes five files to [`outDir`](./config#outdir).

## tokens.css

```css
:root {
	--color-grey-900: #18191c;
	--color-text-default: var(--color-grey-900);
	--type-body: var(--type-body-weight) var(--type-body-size) / var(--type-body-leading) var(--type-body-family);
}

[data-theme] {
	--color-action-primary: var(--color-accent);
}

[data-mode="dark"] {
	--color-text-default: var(--color-grey-50);
}

[data-mode] {
	--button-text: var(--color-text-on-accent);
}
```

In order: every token on `:root`; the [theme block](../guide/themes-and-contexts#themeable-tokens); then for each modifier, one block per context and one for the tokens that depend on them. Empty blocks are left out.

## media.css

```css
@custom-media --sm (max-width: 640px);
@custom-media --reduced-motion (prefers-reduced-motion: reduce);
```

## tokens.js and tokens.d.ts

```ts
export const names: Readonly<Record<TokenPath, TokenVar>>;
export const values: Readonly<Record<TokenPath, string>>;
export const themeable: readonly ThemeableVar[];
export const contexts: Readonly<Record<Modifier, readonly string[]>>;
export const media: Readonly<Record<string, string>>;
export function token(path: TokenPath): `var(${TokenVar})`;
```

`TokenPath`, `TokenVar`, `ThemeableVar`, `Modifier` and `MediaName` are string unions of your actual tokens.

## tokens.json

The manifest. Lint, the contrast helper and the Paper sync all read it; so can Storybook or your own scripts.

```json
{
	"version": "2025.10",
	"generator": "deckle-tokens",
	"prefix": "",
	"themeable": "[data-theme]",
	"modifiers": {
		"mode": { "attribute": "data-mode", "default": "light", "contexts": ["light", "dark"] }
	},
	"contextValues": {
		"mode=dark": { "color.text.default": "#f7f7f8" }
	},
	"media": { "sm": "(max-width: 640px)" },
	"tokens": [
		{
			"path": "color.text.default",
			"css": "--color-text-default",
			"type": "color",
			"tier": "semantic",
			"value": "var(--color-grey-900)",
			"resolved": "#18191c",
			"description": "Body text and headings",
			"themeable": false,
			"source": { "file": "semantic/color.tokens.json", "path": ["color", "text", "default"] },
			"paper": { "type": "color", "value": "var(--color-grey-900)" }
		}
	]
}
```

| Field      | Meaning                                                                |
| ---------- | ---------------------------------------------------------------------- |
| `value`    | The CSS value, with references as `var()`                              |
| `resolved` | The value with every reference followed, in the default context        |
| `tier`     | `base`, `semantic`, `component`, or `derived` for type role shorthands |
| `scoped`   | The theme selector, when the token is declared again there             |
| `source`   | The file, from the resolver’s folder, and the path within it           |
| `paper`    | The Paper kind and value, when the token syncs                         |
