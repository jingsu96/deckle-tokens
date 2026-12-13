<p align="center">
  <img src="docs/public/logo.svg" width="72" height="72" alt="">
</p>

<h1 align="center">deckle</h1>

<p align="center">
  Design tokens in the W3C format, built into CSS and kept in step with <a href="https://paper.design">Paper</a>.
</p>

<p align="center">
  <a href="https://github.com/jingsu96/deckle-tokens/actions/workflows/ci.yml"><img src="https://github.com/jingsu96/deckle-tokens/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/deckle-tokens"><img src="https://img.shields.io/npm/v/deckle-tokens.svg" alt="npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-blue.svg" alt="MIT licence"></a>
</p>

<p align="center">
  <a href="https://jingsu96.github.io/deckle-tokens/">Docs</a> ·
  <a href="https://jingsu96.github.io/deckle-tokens/guide/getting-started/">Getting started</a> ·
  <a href="https://jingsu96.github.io/deckle-tokens/guide/paper-sync/">Paper sync</a> ·
  <a href="https://jingsu96.github.io/deckle-tokens/reference/config/">Config</a>
</p>

---

`deckle-tokens` takes token files written in the [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/) and its [Resolver Module](https://www.designtokens.org/tr/2025.10/resolver/), and gives you:

- **CSS variables** that keep references as `var()`, so a theme can change one token and everything built on it follows.
- **Theme and context blocks**: tokens that depend on a themeable token are declared again under your theme selector, and each resolver modifier becomes `[data-<modifier>="<context>"]` blocks.
- **`@custom-media`**, **typed JavaScript** (`token('color.accent')`, `TokenPath`, `ThemeableVar`) and a **JSON manifest** of every token.
- **Checks** that stop the build: base, semantic and component tiers, missing descriptions, and WCAG contrast pairs in every context.
- **A two-way sync with Paper**, with a three-way lock that knows who changed what since the last sync.
- **A stylelint config** made from your tokens, a **PostCSS preset** and a **contrast helper** for your own tests.

## Why

[Paper](https://paper.design) stores design tokens natively, as CSS variables, and its desktop app runs an MCP server that can read and write them. What it doesn’t have is a token plugin like Figma’s Variables plugins, or a REST API. So there is no ready-made way to keep a code repository and a Paper file agreeing on the same tokens.

deckle fills that gap. Your token files stay the source of truth in Git, Style Dictionary 5 does the parsing, and `deckle paper` talks to Paper over its MCP connection to push changes out and pull designers’ changes back in as a diff you can review.

deckle is an independent project. It isn’t made by, or affiliated with, Paper.

## Quick start

Node 24 or later.

```bash
npm install --save-dev deckle-tokens
npx deckle init
npx deckle build
```

`init` adds a `deckle.config.ts` and a small starter token set with light and dark modes. `build` writes `dist/tokens.css`, `media.css`, `tokens.js`, `tokens.d.ts` and `tokens.json`.

```css
@import "dist/tokens.css";

.button {
	background: var(--button-background);
	border-radius: var(--button-radius);
	font: var(--type-body);
}

@media (--sm) {
	.button {
		width: 100%;
	}
}
```

```html
<body data-mode="dark">
	<section data-theme style="--color-accent: #c2410c; --font-heading: Fraunces">…</section>
</body>
```

## Config

```ts
import { defineConfig } from 'deckle-tokens';

export default defineConfig({
	resolver: 'tokens/tokens.resolver.json',
	extension: 'com.example.tokens',
	themeable: { selector: '[data-theme]' },
	typeRoles: { group: 'type' },
	media: {
		sm: '(max-width: {breakpoint.sm})',
		'can-hover': '(hover: hover) and (pointer: fine)',
	},
	contrast: [{ fg: 'color.text.default', bg: ['color.surface.default', 'color.surface.raised'], min: 7 }],
	paper: { file: '01ABCDEFGHJKMNPQRSTVWXYZ00' },
});
```

Every option is in the [config reference](https://jingsu96.github.io/deckle-tokens/reference/config/).

## Commands

| Command                       | What it does                                                                |
| ----------------------------- | --------------------------------------------------------------------------- |
| `deckle build [--watch]`      | Checks the tokens and writes the five output files                          |
| `deckle paper status`         | Lists tokens changed in code, changed in Paper, or changed in both          |
| `deckle paper push [--force]` | Makes Paper match the code. Refuses if Paper has changes you haven’t pulled |
| `deckle paper pull`           | Writes Paper’s changes into the token files, ready for review               |
| `deckle init`                 | Adds a starter config and token set                                         |

## How the Paper sync works

```
 token files ── build ──► dist/tokens.json ── push ──► Paper file
      ▲                                                    │
      └───────────────────── pull ◄───────────────────────┘
               paper.lock.json remembers the last agreed values
```

Each token is compared three ways: the code, Paper, and `paper.lock.json` from the last sync. If only the code changed, `push` sends it. If only Paper changed, `pull` writes it into the right token file. If both changed, deckle stops and shows all three values so a person decides.

New tokens made in Paper land in an inbox file for someone to place. A one-time rename list renames old Paper tokens in place, so designs bound to them stay bound. Read more in the [Paper sync guide](https://jingsu96.github.io/deckle-tokens/guide/paper-sync/).

## Limits

- Paper’s token types are colour, font family, font size, font weight, letter spacing, line height, opacity, radius, spacing, breakpoint and container. Shadows, motion (durations and easing), z-index, borders and component tokens stay in code.
- A Paper token holds one value, so only the default context of each modifier is synced.
- The sync needs the Paper desktop app running on the same machine.
- Colours pulled from Paper must be hex.

More in [Limits](https://jingsu96.github.io/deckle-tokens/guide/limits/).

## Library

```ts
import { build, loadConfig, plan, checkContrast } from 'deckle-tokens';
import { stylelintConfig } from 'deckle-tokens/stylelint';
import { postcssPreset } from 'deckle-tokens/postcss';
import { assertContrast, readManifest } from 'deckle-tokens/contrast';
```

See the [API reference](https://jingsu96.github.io/deckle-tokens/reference/api/).

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) to get set up, and the [code of conduct](CODE_OF_CONDUCT.md). Report security problems as described in [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE) © Jing Su
