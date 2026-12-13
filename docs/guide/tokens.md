# Writing tokens

## Files and the resolver

Token files follow the [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/). Each ends in `.tokens.json`, and every token has a `$value` and a `$type` (on the token or a parent group).

A [resolver](https://www.designtokens.org/tr/2025.10/resolver/) file lists the files in the order they apply:

```json
{
	"$schema": "https://www.designtokens.org/schemas/2025.10/resolver.json",
	"version": "2025.10",
	"sets": {
		"base": { "sources": [{ "$ref": "base/color.tokens.json" }, { "$ref": "base/size.tokens.json" }] },
		"semantic": { "sources": [{ "$ref": "semantic/color.tokens.json" }] },
		"component": { "sources": [{ "$ref": "component/button.tokens.json" }] }
	},
	"modifiers": {
		"mode": {
			"contexts": { "light": [], "dark": [{ "$ref": "contexts/dark.tokens.json" }] },
			"default": "light"
		}
	},
	"resolutionOrder": [
		{ "$ref": "#/sets/base" },
		{ "$ref": "#/sets/semantic" },
		{ "$ref": "#/sets/component" },
		{ "$ref": "#/modifiers/mode" }
	]
}
```

Paths in `$ref` are relative to the resolver. deckle refuses a resolver whose `version` isn’t `2025.10`.

## Three tiers

```
 base              semantic                    component
 raw values        what each value is for      one component’s own knobs
 ─────────         ──────────────────────      ─────────────────────────
 grey.900   ───►   color.text.default   ───►   button.text
 radius.md  ───►   radius.control       ───►   button.radius
```

A token’s tier is the name of the resolver set its file belongs to. By default the sets are called `base`, `semantic` and `component`; change the names with [`tiers`](../reference/config#tiers). Files in a modifier context, and sets with other names, count as semantic.

The build stops, listing every problem at once, when:

- a **base** token points at another token (base tokens hold raw values);
- a **component** colour points at a base colour, skipping the semantic tier;
- a **semantic** token has no `$description`, and neither does its parent group.

Each rule can be turned off with [`rules`](../reference/config#rules).

## Names

A token’s CSS name is its path joined with dashes: `color.text.muted` becomes `--color-text-muted`. Set [`prefix`](../reference/config#prefix) to add one, such as `--ds-color-text-muted`.

If you sync with Paper, follow the Tailwind 4 namespaces Paper uses (`color`, `font`, `font-weight`, `text`, `leading`, `tracking`, `spacing`, `radius`, `breakpoint`, `container`, `opacity`). deckle uses them to tell Paper which kind of token each one is: see [which tokens go to Paper](./paper-sync#which-tokens-go-to-paper).

## Values

| `$type`       | CSS                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------- |
| `color`       | `#rrggbb`, `rgb(r g b / a%)` or `transparent`. Colours outside sRGB use their `hex` fallback |
| `dimension`   | `16px`, `1.5rem`, `0`                                                                        |
| `duration`    | `200ms`                                                                                      |
| `fontFamily`  | `Inter, "Source Serif 4", serif`                                                             |
| `fontWeight`  | `600`                                                                                        |
| `number`      | `1.5`, or with a unit from extensions (below)                                                |
| `cubicBezier` | `cubic-bezier(0.2, 0, 0, 1)`                                                                 |
| `shadow`      | One or more layers, with `inset`                                                             |
| `border`      | `1px solid var(--color-ink)`                                                                 |
| `transition`  | `200ms cubic-bezier(…) 0`                                                                    |

Any part of a value can be a reference: `"{color.text.default}"`. References stay as `var()` in `tokens.css` and are resolved in `tokens.json`.

## Extensions

deckle reads a few settings from `$extensions` under your reverse-domain key, set by [`extension`](../reference/config#extension) (`dev.deckle` by default):

```json
{
	"tracking": {
		"$type": "number",
		"$value": -0.02,
		"$extensions": {
			"com.example.tokens": { "unit": "em", "scaledBy": "font-heading-tightness" }
		}
	}
}
```

| Key         | Effect                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ |
| `themeable` | `true` marks a token themes may change. See [Themes and contexts](./themes-and-contexts)                                 |
| `unit`      | Writes a `number` with this unit: `-0.02em`                                                                              |
| `scaledBy`  | Multiplies by another token: `calc(-0.02em * var(--font-heading-tightness))`. Give a token path or CSS name without `--` |
| `paper`     | `false` keeps a token out of Paper; a Paper type such as `"spacing"` forces one                                          |

## Type roles

Set [`typeRoles`](../reference/config#typeroles) and every group of the form `type.<role>` with `size`, `leading`, `weight` and `family` gets a `font` shorthand:

```css
--type-body: var(--type-body-weight) var(--type-body-size)/var(--type-body-leading) var(--type-body-family);
```

```css
h2 {
	font: var(--type-heading);
	letter-spacing: var(--type-heading-tracking);
}
```

Role leaves don’t each need a `$description`: describe the role group instead.
