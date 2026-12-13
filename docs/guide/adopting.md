# Adopting deckle

How to move an existing project onto deckle, whether it has DTCG files already or something else.

## From DTCG files and Style Dictionary

1. Install deckle and remove your own build script for tokens.
2. Write a resolver if you don’t have one, listing your files in sets. Name the sets after your tiers, or map them with [`tiers`](../reference/config#tiers).
3. Write `deckle.config.ts`:

```ts
import { defineConfig } from 'deckle-tokens';

export default defineConfig({
	resolver: 'src/tokens.resolver.json',
	extension: 'com.yourcompany.tokens',
	rules: { descriptions: 'off' },
});
```

4. Run `npx deckle build` and fix what it reports. Turning rules off at first, then on one at a time, keeps the change small.
5. Compare the new `dist/tokens.css` with your old output. With the same names, the variables should match.
6. Point your CSS, stylelint and PostCSS at the new files.

## Your extension key

If your token files already use a key in `$extensions` (say `app.example`), set `extension: 'app.example'`. deckle reads `themeable`, `unit`, `scaledBy` and `paper` from it and ignores the rest.

## Your existing Paper sync

If you already sync with Paper some other way, keep your lock file: deckle’s `paper.lock.json` stores `{ file, hash, tokens }`, where each token is `{ type, value, description? }` keyed by CSS name. Point [`paper.lock`](../reference/config#paper) at yours. Run `deckle paper status` first; it should report every token as matching.

## A monorepo

Put deckle in the package that owns the tokens, with its config there. Other packages import the built files:

```json
{
	"name": "@acme/tokens",
	"exports": {
		".": { "types": "./dist/tokens.d.ts", "default": "./dist/tokens.js" },
		"./tokens.css": "./dist/tokens.css",
		"./media.css": "./dist/media.css",
		"./tokens.json": "./dist/tokens.json"
	},
	"scripts": {
		"build": "deckle build",
		"watch": "deckle build --watch",
		"paper": "deckle paper"
	}
}
```

Point the stylelint config at the manifest from the repository root:

```js
export default stylelintConfig({ manifest: 'packages/tokens/dist/tokens.json' });
```
