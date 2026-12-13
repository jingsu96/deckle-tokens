# Themes and contexts

## The problem with var()

A CSS variable that points at another one is worked out where it is declared. So this:

```css
:root {
	--color-accent: #4f46e5;
	--button-background: var(--color-accent);
}
```

```html
<section style="--color-accent: #c2410c">
	<button>Still indigo</button>
</section>
```

leaves the button indigo: `--button-background` was resolved on `:root`, before the section changed the accent.

## Themeable tokens

Mark the tokens a theme may change:

```json
{
	"accent": {
		"$type": "color",
		"$value": "{color.indigo.600}",
		"$description": "The brand colour. Themes can change it.",
		"$extensions": { "com.example.tokens": { "themeable": true } }
	}
}
```

deckle follows every reference to find each token that depends on a themeable one, directly or through others, and declares those again under your theme selector:

```css
[data-theme] {
	--color-action-primary: var(--color-accent);
	--button-background: var(--color-action-primary);
	--type-heading:
		var(--type-heading-weight) var(--type-heading-size) / var(--type-heading-leading) var(--type-heading-family);
}
```

Now a theme is one attribute and a few properties:

```html
<section data-theme style="--color-accent: #c2410c; --font-heading: Fraunces">…</section>
```

The selector is `[data-theme]` unless you set [`themeable.selector`](../reference/config#themeable). `tokens.d.ts` exports a `ThemeableVar` type, so code that sets theme properties breaks at compile time if a token is renamed.

## Contexts from resolver modifiers

Each modifier in the resolver becomes a set of blocks, one per context:

```css
[data-mode="light"] { --color-surface-default: var(--color-white); … }
[data-mode="dark"]  { --color-surface-default: var(--color-grey-950); … }
[data-mode]         { --card-background: var(--color-surface-raised); … }
```

The first blocks set the tokens each context changes. The last re-declares everything that depends on them, so it resolves inside the element too. Put `data-mode="dark"` on any element, not only the root, and its subtree follows.

The attribute is `data-<modifier>` unless you set [`modifiers`](../reference/config#modifiers):

```ts
modifiers: {
	mode: {
		attribute: 'data-colour-scheme';
	}
}
```

A context file may only change tokens that exist outside it. Each modifier is resolved with the others at their defaults.

`tokens.json` records the resolved value of every changed token in each context under `contextValues`, keyed `mode=dark`. The [contrast checks](./contrast) use them.
