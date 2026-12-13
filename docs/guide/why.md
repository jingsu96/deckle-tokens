# Why deckle

## The gap

[Paper](https://paper.design) treats design tokens as a first-class part of a file. They are CSS custom properties, named the same way Tailwind 4 names its theme (`--color-*`, `--spacing-*`, `--radius-*` and so on), and designs bind to them directly.

Paper’s desktop app also runs an [MCP](https://modelcontextprotocol.io) server on your machine. It can list a file’s tokens (`get_tokens`), create them (`create_tokens`) and update, rename or delete them (`set_tokens`).

What Paper doesn’t have is what teams lean on in Figma: a token plugin such as Tokens Studio, or a REST API for variables. Without one of those, there is no ready-made way to keep a Paper file and a code repository agreeing on the same tokens. People copy values by hand, and the two drift.

## What deckle does

deckle keeps the token files in your repository as the source of truth, and treats Paper as a second place those tokens live.

- **Build.** It reads W3C DTCG 2025.10 token files through a resolver, checks them, and writes CSS variables, custom media, typed JavaScript and a JSON manifest.
- **Sync.** It talks to Paper over the MCP connection the desktop app already serves. `push` sends code changes to Paper; `pull` writes Paper changes into your token files as an ordinary diff.
- **Guard.** It compares three versions of every token (the code, Paper and the last sync) so it can tell a designer’s change from a developer’s, and stops when both changed the same token.

## Why the W3C format

The [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/) is the first stable version of the W3C Community Group standard. Tools that read it can share token files. deckle uses the [Resolver Module](https://www.designtokens.org/tr/2025.10/resolver/) too: it says which files make up your tokens, in what order, and which modifiers (light and dark, say) swap in other files.

[Style Dictionary 5](https://styledictionary.com) does the parsing and reference checks. deckle adds what a design system with themes and a design tool needs on top.

## Who it’s for

- Teams that design in Paper and build for the web.
- Design systems with tiers: raw base values, semantic roles, and component tokens.
- Products where users or brands change a few tokens (an accent colour, a heading font) and everything built on them should follow.

You can use deckle without Paper at all: `deckle build` and the lint and contrast helpers stand on their own.
