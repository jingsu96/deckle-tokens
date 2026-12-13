# Syncing with Paper

## How deckle reaches Paper

The Paper desktop app serves an MCP connection at `http://127.0.0.1:29979/mcp` while it is open. deckle connects to it over Streamable HTTP and uses three of its tools:

| Tool            | deckle uses it to                                 |
| --------------- | ------------------------------------------------- |
| `get_tokens`    | Read every token in the file, with a content hash |
| `create_tokens` | Add tokens new in code                            |
| `set_tokens`    | Change values and descriptions, rename and delete |

Nothing leaves your machine. Set [`paper.url`](../reference/config#paper) or `DECKLE_PAPER_URL` if Paper serves somewhere else.

## Set up

1. Open the file in Paper.
2. Put its id in your config:

```ts
export default defineConfig({
	paper: { file: '01ABCDEFGHJKMNPQRSTVWXYZ00' },
});
```

You can also set `DECKLE_PAPER_FILE`, which wins over the config.

3. Commit `paper.lock.json` once it exists. It is how deckle remembers the last sync, for everyone on the team.

## Three ways to compare

```
 token files ── build ──► dist/tokens.json ── push ──► Paper file
      ▲                                                    │
      └───────────────────── pull ◄───────────────────────┘
               paper.lock.json remembers the last agreed values
```

A two-way comparison can only say that code and Paper differ. It can’t say who changed. So deckle compares three things for every token: the **code**, **Paper**, and the **lock** written at the last sync.

| Code vs lock          | Paper vs lock | deckle calls it | What happens                             |
| --------------------- | ------------- | --------------- | ---------------------------------------- |
| same                  | same          | `same`          | Nothing                                  |
| changed               | same          | `code-changed`  | `push` sends it                          |
| same                  | changed       | `paper-changed` | `pull` writes it; `push` refuses         |
| changed               | changed       | `conflict`      | Both refuse; you decide                  |
| new                   | absent        | `code-new`      | `push` creates it                        |
| absent                | new           | `paper-new`     | `pull` adds it to the inbox              |
| deleted               | same          | `code-deleted`  | `push` deletes it from Paper             |
| same                  | deleted       | `paper-deleted` | `pull` reports it; you delete it in code |
| differ, no lock entry |               | `never-synced`  | `push` takes the code’s value            |

Values are compared after normalising: `#fff`, `#FFFFFF` and `#ffffffff` are the same colour, `45%` and `0.45` the same opacity, and font lists match however they are quoted. Descriptions count too, so a description written in Paper comes back on `pull`.

## status

```bash
npx deckle paper status
```

```
186 tokens match.

Changed in Paper (pull): 1
  --color-grey-600: #60636C → #5A5D66 (“Muted grey”)

New in code (push adds them to Paper): 2
  --spacing-16: 64px
  --radius-pill: var(--radius-full)

Changed on both sides (decide, then edit one side): 1
  --color-accent: last synced var(--color-indigo-600), code var(--color-indigo-700), Paper #C2410C
```

If Paper’s content hash has moved since the lock was written, `status` says so too.

## push

```bash
npx deckle paper push
```

Makes Paper match the code: renames, creates, updates and deletes, in that order. New tokens go in base-first, so aliases always have something to point at. Then it reads Paper back and writes the lock.

`push` refuses while Paper has changes the code doesn’t (`paper-changed` or `conflict`). Pull first, or overwrite them:

```bash
npx deckle paper push --force
```

## pull

```bash
npx deckle paper pull
```

Writes Paper’s changes into the token files, at the path each token came from, so you get an ordinary diff to review and commit. References come back as references: if a designer points `--color-focus` at `var(--color-accent)`, the file gets `"{color.accent}"`.

`pull` refuses when the same token changed on both sides. Change one side so they agree, then pull again.

### Tokens made in Paper

New tokens land in an inbox file, `from-paper.tokens.json` beside your resolver (set [`paper.inbox`](../reference/config#paper)), which deckle adds to your semantic set. Each gets a placeholder description and its Paper type in `$extensions`, so it keeps syncing even before it has a proper home. Move it to the right file and describe it; the next `push` sends the description to Paper.

### Tokens deleted in Paper

`pull` lists them but doesn’t delete code. Delete them in the token files if you agree, or `push --force` to put them back.

## Renaming tokens that designs already use

Paper binds designs to tokens by name. To rename without unbinding them, list the old names once:

```ts
paper: {
	file: '…',
	renamed: { '--color-ink': '--color-text-default', '--font-sans': '--font-ui' },
},
```

The next `push` renames each old Paper token in place and sets its new value. Entries whose rename has happened are ignored, so the list can stay until you tidy it.

## Which tokens go to Paper

Paper holds eleven kinds of token. deckle decides each token’s kind like this, first match wins:

1. Component-tier tokens never go to Paper.
2. `$extensions.<key>.paper`: `false` keeps it out; a kind such as `"spacing"` forces it.
3. Your [`paper.types`](../reference/config#paper) rules, in order.
4. `$type` of `color`, `fontFamily` or `fontWeight` maps straight across.
5. For `dimension` and `number` tokens, the path:

| Path                               | `$type`             | Paper kind      |
| ---------------------------------- | ------------------- | --------------- |
| `type.*.size`                      | dimension           | `fontSize`      |
| `type.*.leading`                   | dimension or number | `lineHeight`    |
| `type.*.tracking`                  | dimension or number | `letterSpacing` |
| `text.**`, `font-size.**`          | dimension           | `fontSize`      |
| `leading.**`, `line-height.**`     | dimension or number | `lineHeight`    |
| `tracking.**`, `letter-spacing.**` | dimension or number | `letterSpacing` |
| `spacing.**`                       | dimension           | `spacing`       |
| `radius.**`                        | dimension           | `radius`        |
| `breakpoint.**`                    | dimension           | `breakpoint`    |
| `container.**`                     | dimension           | `container`     |
| `opacity.**`                       | number              | `opacity`       |

(`type` is your [`typeRoles`](../reference/config#typeroles) group.) Everything else stays in code: shadows, durations, easing, z-index, borders and the like. See [Limits](./limits).

A token that points at another synced token goes to Paper as `var(--other)`, so the alias survives. One that points at a token Paper can’t hold goes as its resolved value.

## A team workflow

- Developers change tokens in code, then `push` after merging.
- Designers change tokens in Paper. Someone runs `pull`, reviews the diff and opens a pull request.
- Run `status` before either, and whenever the hash warning appears.
- `deckle paper` needs the desktop app, so it runs on a person’s machine, not in CI. Run `deckle build` in CI so broken tokens never merge.
