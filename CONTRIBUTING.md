# Contributing

Thanks for helping. Bug reports, docs fixes and pull requests are all welcome.

## Set up

You need Node 24 and pnpm 11 (Corepack will pick the right pnpm from `package.json`).

```bash
pnpm install
pnpm test
```

| Script            | What it does                                                 |
| ----------------- | ------------------------------------------------------------ |
| `pnpm test`       | Runs the tests once with Vitest                              |
| `pnpm test:watch` | Runs the tests on every save                                 |
| `pnpm typecheck`  | Checks types across `src`, `test` and `starter`              |
| `pnpm lint`       | Runs Biome (format and lint)                                 |
| `pnpm lint:fix`   | Fixes what Biome can                                         |
| `pnpm build`      | Compiles `src` to `dist`                                     |
| `pnpm docs:dev`   | Serves the docs site with live reload at http://localhost:3000/deckle-tokens/ |
| `pnpm docs:build` | Builds the docs as a static site in `docs/out`                |
| `pnpm docs:preview` | Serves `docs/out` at http://localhost:3001/deckle-tokens/, as GitHub Pages will |

The CLI runs straight from source on Node 24, which is handy while you work:

```bash
node src/cli.ts build --config starter/deckle.config.ts
```

## How the code is laid out

| File                  | Job                                                               |
| --------------------- | ----------------------------------------------------------------- |
| `src/config.ts`       | `defineConfig`, defaults and loading `deckle.config.ts`           |
| `src/build.ts`        | Reads the resolver, checks tiers, writes CSS, JS and the manifest |
| `src/values.ts`       | Turns DTCG values into CSS and Paper values                       |
| `src/sync.ts`         | The three-way plan: code, Paper and the lock                      |
| `src/paper/client.ts` | Talks to Paper’s MCP server                                       |
| `src/paper/index.ts`  | `status`, `push` and `pull`                                       |
| `src/contrast.ts`     | WCAG contrast maths and checks                                    |
| `src/stylelint.ts`    | The stylelint config factory                                      |
| `src/postcss.ts`      | The PostCSS preset                                                |
| `src/cli.ts`          | The `deckle` command                                              |
| `starter/`            | What `deckle init` copies, and the main test fixture              |

## The docs site

The docs are a [Fumadocs](https://www.fumadocs.dev) site in `docs/`: Next.js with a static export, served from GitHub Pages under `/deckle-tokens/`. It is its own private workspace package, so its dependencies never reach the published `deckle-tokens` package.

- Pages are MDX files in `docs/content/docs`. Each starts with `title` and `description` front matter.
- `meta.json` in each folder sets the sidebar order. `guide` and `reference` are root folders, shown as tabs.
- Link between pages with site paths such as `/guide/paper-sync#push`; the base path is added for you.
- Fumadocs components are available in every page without imports: `Callout`, `Tabs` and `Tab`, `Steps` and `Step`, `Cards` and `Card`. Code blocks get a copy button.
- Search is built at build time into `/api/search` and runs in the browser.

## House style

- Biome formats everything: tabs, single quotes, lines up to 120 characters.
- Name things so the code reads without comments.
- Docs, messages and errors are in plain British English. Say what went wrong and what to do next.
- Keep dependencies few. Tools that only some users need, such as stylelint or PostCSS, are optional peer dependencies.

## Tests

Every change to behaviour comes with a test. Token sets for tests live in `test/fixtures`, or use the starter through `starterCopy()` in `test/helpers.ts`.

The Paper sync tests use `FakePaper`, an in-memory stand-in for Paper’s MCP server. If you change how deckle talks to Paper, please also try it by hand against the Paper desktop app, and say so in the pull request.

## Changesets and versions

deckle follows [Semantic Versioning](https://semver.org). If users will notice your change, run `pnpm changeset` and describe it in a sentence or two. See `.changeset/README.md` for which bump to choose.

## Releasing

Maintainers only. Merging to `main` makes the Release workflow open (or update) a “Release” pull request that bumps the version and writes `CHANGELOG.md`. Merging that pull request publishes to npm with provenance.

The workflow publishes with npm trusted publishing, or with an `NPM_TOKEN` secret where that isn’t set up.

## Conduct

Everyone taking part agrees to the [code of conduct](CODE_OF_CONDUCT.md).
