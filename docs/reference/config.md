# Config

deckle looks for `deckle.config.ts`, `.mts`, `.js` or `.mjs` in the folder you run it from, or the file given with `--config`. Paths in the config are relative to the config file.

```ts
import { defineConfig } from 'deckle-tokens';

export default defineConfig({
	resolver: 'tokens/tokens.resolver.json',
});
```

Node 24 runs TypeScript configs directly. Use `.ts` in a package with `"type": "module"`, or `.mts` anywhere.

Every option is optional.

## resolver

`string`, default `'tokens/tokens.resolver.json'`

The DTCG 2025.10 resolver file. Its folder is where token file paths start.

## outDir

`string`, default `'dist'`

Where the output files go. `deckle build --out <dir>` overrides it.

## extension

`string`, default `'dev.deckle'`

The reverse-domain key deckle reads in `$extensions`. Use your own, such as `com.example.tokens`. See [extensions](../guide/tokens#extensions).

## prefix

`string`, default `''`

Added to every CSS name: `prefix: 'ds-'` makes `--ds-color-accent`. Paper names include it too.

## tiers

`{ base?: string; semantic?: string; component?: string }`, default `{ base: 'base', semantic: 'semantic', component: 'component' }`

The resolver set names for each tier. Tokens in other sets, and in modifier contexts, are semantic.

## rules

| Rule              | Default   | Stops the build when                                           |
| ----------------- | --------- | -------------------------------------------------------------- |
| `baseReferences`  | `'error'` | A base token points at another token                           |
| `componentColors` | `'error'` | A component colour points at a base colour                     |
| `descriptions`    | `'error'` | A semantic token, and its parent group, have no `$description` |
| `contrast`        | `'error'` | A [`contrast`](#contrast) pair falls short                     |

Set any to `'off'`.

## themeable

`{ selector?: string } | false`, default `{ selector: '[data-theme]' }`

The selector under which tokens that depend on a themeable token are declared again. `false` writes no theme block. See [Themes and contexts](../guide/themes-and-contexts).

## modifiers

`Record<string, { attribute?: string }>`, default `{}`

The attribute for each resolver modifier. Without one, modifier `mode` uses `data-mode`.

```ts
modifiers: {
	mode: {
		attribute: 'data-colour-scheme';
	}
}
```

## typeRoles

`{ group?: string } | false`, default `false`

Turns on [type roles](../guide/tokens#type-roles): a `font` shorthand for each `<group>.<role>`. `{}` uses the group `type`.

## media

`Record<string, string | (tokens) => string>`, default `{}`

Custom media names for `media.css`. Strings can include token paths in braces; functions get `value(path)` and `number(path)`:

```ts
media: {
	sm: '(max-width: {breakpoint.sm})',
	'above-md': (t) => `(min-width: ${t.number('breakpoint.md') + 1}px)`,
	'reduced-motion': '(prefers-reduced-motion: reduce)',
},
```

## contrast

`{ fg: string; bg: string | string[]; min: number }[]`, default `[]`

Colour pairs checked at build time, in every context. See [Contrast checks](../guide/contrast).

## paper

| Option     | Default                        | Meaning                                                            |
| ---------- | ------------------------------ | ------------------------------------------------------------------ |
| `file`     | `''`                           | The Paper file id. `DECKLE_PAPER_FILE` overrides it                |
| `url`      | `'http://127.0.0.1:29979/mcp'` | Paper’s MCP address. `DECKLE_PAPER_URL` overrides it               |
| `lock`     | `'paper.lock.json'`            | The lock file, from the config’s folder                            |
| `inbox`    | `'from-paper.tokens.json'`     | Where new Paper tokens land, from the resolver’s folder            |
| `inboxSet` | your semantic set              | The resolver set the inbox is added to                             |
| `renamed`  | `{}`                           | Old Paper name → new name, renamed on the next push                |
| `types`    | `[]`                           | Rules for which Paper kind a token is, checked before the defaults |

`types` rules match token paths, where `*` is one segment and `**` any number:

```ts
paper: {
	types: [
		{ match: 'size.icon.*', type: 'spacing' },
		{ match: 'legacy.**', type: false },
	],
},
```

See [which tokens go to Paper](../guide/paper-sync#which-tokens-go-to-paper).

## Environment variables

| Variable            | Overrides    |
| ------------------- | ------------ |
| `DECKLE_PAPER_FILE` | `paper.file` |
| `DECKLE_PAPER_URL`  | `paper.url`  |
