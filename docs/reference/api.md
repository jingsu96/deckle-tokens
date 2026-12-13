# API

Everything the CLI does is available from JavaScript. The package is ESM only and ships its own types.

```ts
import { build, loadConfig } from 'deckle-tokens';

const config = await loadConfig();
const { entries, manifest, css } = await build(config, { write: false });
```

## Entry points

| Import                    | What’s in it                                           |
| ------------------------- | ------------------------------------------------------ |
| `deckle-tokens`           | Everything below                                       |
| `deckle-tokens/contrast`  | Contrast helpers only, with no Style Dictionary import |
| `deckle-tokens/sync`      | The sync planner only                                  |
| `deckle-tokens/stylelint` | `stylelintConfig`                                      |
| `deckle-tokens/postcss`   | `postcssPreset`                                        |

## Config

| Export                         | Description                                           |
| ------------------------------ | ----------------------------------------------------- |
| `defineConfig(config)`         | Returns the config, typed                             |
| `loadConfig(path?, cwd?)`      | Finds and loads a config file, then fills in defaults |
| `resolveConfig(config, root?)` | Fills in defaults for a config object                 |
| `findConfig(cwd?)`             | The path of the config file, if any                   |
| `Config`, `ResolvedConfig`     | Types                                                 |

## Build

### `build(config?, options?)`

Builds the tokens. `config` is a `Config` or `ResolvedConfig`; a `Config` is resolved from `process.cwd()`.

| Option   | Default      | Meaning                        |
| -------- | ------------ | ------------------------------ |
| `outDir` | the config’s | Where to write                 |
| `write`  | `true`       | `false` builds without writing |

Returns `{ entries, manifest, css, files }`. Throws a `TokenError`, with a `problems` array, when the tokens break a rule.

`readResolver(path)` reads and checks a resolver file. `matchPath(pattern, path)` matches a token path against a `*` and `**` pattern.

## Sync planning

These are pure functions, with no Paper connection, so you can use them to build your own sync or review tool.

### `plan(code, paper, lock, renamed?)`

Each side is a `Map` from CSS name to `{ type, value, description? }`. Returns one `Step` per token, sorted by name. See the [table of step kinds](../guide/paper-sync#three-ways-to-compare).

```ts
import { plan, norm } from 'deckle-tokens/sync';

const steps = plan(
	new Map([['--color-accent', { type: 'color', value: '#4F46E5' }]]),
	new Map([['--color-accent', { type: 'color', value: '#C2410C' }]]),
	new Map([['--color-accent', { type: 'color', value: '#4F46E5' }]]),
);
```

| Export             | Description                                     |
| ------------------ | ----------------------------------------------- |
| `norm(value)`      | Normalises a value so both sides compare fairly |
| `blocksPush(step)` | Whether this step stops a push                  |
| `blocksPull(step)` | Whether this step stops a pull                  |
| `summarise(steps)` | Counts of each step kind                        |

## Paper

| Export                                   | Description                                             |
| ---------------------------------------- | ------------------------------------------------------- |
| `connectPaper(url)`                      | Connects to Paper’s MCP server, returns a `PaperClient` |
| `paperStatus(config, client)`            | `{ ok, steps, text, drift }`                            |
| `paperPush(config, client, { force })`   | `{ ok, steps, text, sent }`                             |
| `paperPull(config, client)`              | `{ ok, steps, text, pulled, deleted }`                  |
| `codeSide(entries)`, `paperSide(tokens)` | Build the sides that `plan` compares                    |
| `fromPaper(type, value, byCss)`          | Turns a Paper value into a DTCG `$type` and `$value`    |
| `describe(steps)`                        | The text `status` prints                                |

`PaperClient` is an interface with `getTokens`, `createTokens`, `setTokens` and `close`. Pass your own to test against something other than the desktop app.

## Contrast

See [Contrast checks](../guide/contrast#in-your-tests).

## Lint and PostCSS

See [Lint and PostCSS](../guide/lint-and-postcss).
