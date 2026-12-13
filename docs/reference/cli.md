# CLI

```
deckle <command> [options]
```

Every command takes `--config <path>` (`-c`). `deckle --help` lists them all, and `deckle --version` prints the version.

Commands exit with `0` when they succeed and `1` when the tokens have problems or a sync step is refused, so they work in scripts and CI.

## deckle build

```bash
deckle build [--watch] [--out <dir>]
```

Checks the tokens and writes `tokens.css`, `media.css`, `tokens.js`, `tokens.d.ts` and `tokens.json`. Files are written whole and swapped in, so a dev server never reads half a file.

| Option          | Meaning                                                      |
| --------------- | ------------------------------------------------------------ |
| `--watch`, `-w` | Build again whenever a file in the resolver’s folder changes |
| `--out <dir>`   | Write here instead of [`outDir`](./config#outdir)            |

When the tokens have problems, it lists every one:

```
Token problems:
  color.also-ink is a base token, so it can’t point at {color.ink}
  color.text needs a $description: say what it is for
  badge.text is a component colour, so it must use a semantic colour, not {color.ink}
```

## deckle paper status

Builds the tokens, reads the Paper file and the lock, and lists what differs. Changes nothing. See [Syncing with Paper](../guide/paper-sync#status).

## deckle paper push

```bash
deckle paper push [--force]
```

Makes Paper match the code, then writes the lock. Refuses, with exit code `1`, while Paper has changes the code doesn’t, unless `--force` (`-f`) is given.

## deckle paper pull

Writes Paper’s changes into the token files and the lock. Refuses, with exit code `1`, when a token changed on both sides.

## deckle init

```bash
deckle init [--force]
```

Copies the starter `deckle.config.ts` and `tokens/` folder here. Refuses to replace existing files unless `--force` is given.
