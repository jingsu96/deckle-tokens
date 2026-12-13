# Security

## Supported versions

Fixes go into the latest minor release. Please upgrade before reporting.

## Reporting a problem

Please don’t open a public issue. Report it privately through [GitHub’s security advisories](https://github.com/jingsu96/deckle-tokens/security/advisories/new). You should hear back within a week.

## What deckle does that matters for security

- `deckle` runs your `deckle.config.ts` as code, like any JavaScript config file. Only run configs you trust.
- `deckle paper` talks to the Paper desktop app on your own machine, at `http://127.0.0.1:29979/mcp` unless you set `paper.url` or `DECKLE_PAPER_URL`. It sends token names, values and descriptions, nothing else.
- `deckle paper pull` writes into your token files, the resolver and `paper.lock.json`. Review the diff before you commit.
- deckle never reads or writes npm or registry credentials.
