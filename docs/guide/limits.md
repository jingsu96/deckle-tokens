# Limits

## What Paper can hold

Paper’s tokens come in eleven kinds: colour, font family, font size, font weight, letter spacing, line height, opacity, radius, spacing, breakpoint and container. So these stay in code and never sync:

- shadows;
- motion: durations, easing curves and transitions;
- z-index and other stacking numbers;
- borders, stroke styles and gradients;
- component-tier tokens, by design: they belong to code, and designers work with semantic tokens.

They still build into CSS, JavaScript and the manifest as usual.

## One value per token

A Paper token holds one value. deckle syncs the default context of each modifier; the dark-mode value of `--color-surface-default` lives only in code.

## The desktop app must be open

`deckle paper` talks to the MCP server inside the Paper desktop app, on the same machine. It can’t run in CI or against Paper on the web.

## Values pulled from Paper

- Colours must be hex (`#RRGGBB` or `#RRGGBBAA`). A colour written in Paper as `oklch()` stops the pull with a message.
- Sizes must be `px`, `rem` or `em`.
- A new token arrives with a flat name in the inbox file (`--text-hero` becomes `text-hero`). Moving it into the right group is up to you.

## Modifiers

Each modifier is resolved on its own, with the other modifiers at their defaults. Combinations, such as a dark mode for a particular brand, need their own context file.

## Composite tokens

`typography` composite tokens aren’t written as CSS yet. Use [type roles](./tokens#type-roles), which give the same `font` shorthand with each part as its own token.
