---
layout: home

hero:
  name: deckle
  text: Design tokens, built and kept in step with Paper
  tagline: W3C DTCG 2025.10 tokens become CSS variables, typed JavaScript and a manifest. A three-way sync keeps them agreeing with your Paper file.
  image:
    src: /logo.svg
    alt: ''
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: Why deckle
      link: /guide/why
    - theme: alt
      text: View on GitHub
      link: https://github.com/jingsu96/deckle-tokens

features:
- title: The W3C format, as written
  details: Token files follow the Design Tokens Format Module 2025.10 and its Resolver Module. Style Dictionary 5 parses them and checks every reference.
- title: CSS that follows themes
  details: References stay as var(). Tokens that depend on a themeable one are declared again under your theme selector, so one change reaches everything built on it.
- title: Contexts from resolver modifiers
  details: A mode, brand or surface modifier becomes [data-mode="dark"] blocks, with the dependents re-declared so they resolve in the right place.
- title: Two-way sync with Paper
  details: Paper has native tokens and an MCP server but no token plugin or REST API. deckle push and pull fill the gap, with a lock that knows who changed what.
- title: Checks that stop the build
  details: Base, semantic and component tiers, required descriptions and WCAG contrast pairs in every context, all listed at once with a clear fix.
- title: Lint, PostCSS and tests
  details: A stylelint config made from your tokens refuses raw values and private base tokens. A PostCSS preset adds custom media. A helper checks contrast in your own tests.

---
