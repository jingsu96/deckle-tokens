# Contrast checks

## At build time

List the pairs that must be readable:

```ts
contrast: [
	{ fg: 'color.text.default', bg: ['color.surface.default', 'color.surface.raised'], min: 7 },
	{ fg: 'color.text.muted', bg: 'color.surface.default', min: 4.5 },
	{ fg: 'color.border.field', bg: 'color.surface.default', min: 3 },
],
```

`deckle build` checks each pair in the default context and in every modifier context where either colour changes, and stops if any falls short:

```
Token problems:
  color.text.muted on color.surface.default (mode=dark) is 3.92:1, needs 4.5:1
```

WCAG 2 asks for 4.5:1 for body text, 3:1 for large text and for the parts of controls people need to see, and 7:1 for the enhanced level.

Translucent colours are mixed into the background before measuring, the way they look on screen. Turn the check off with `rules: { contrast: 'off' }` and run it in tests instead if you prefer.

## In your tests

`deckle-tokens/contrast` works with any test runner:

```ts
import { checkContrast, readManifest } from 'deckle-tokens/contrast';
import { describe, expect, it } from 'vitest';
import config from '../deckle.config.ts';

const results = checkContrast(readManifest('dist/tokens.json'), config.contrast ?? []);

describe('contrast', () => {
	for (const r of results)
		it(r.label, () => {
			expect(r.ratio).toBeGreaterThanOrEqual(r.min);
		});
});
```

Or throw on the first failure, listing them all:

```ts
import { assertContrast, readManifest } from 'deckle-tokens/contrast';

assertContrast(readManifest(), [{ fg: 'color.accent', bg: 'color.surface.default', min: 4.5 }]);
```

| Function                                       | Returns                                                                                                                     |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `contrastRatio(fg, bg)`                        | The WCAG ratio of two CSS colours (hex or `rgb()`)                                                                          |
| `checkContrast(manifest, pairs, { contexts })` | One result per pair, background and context. `contexts` is `'all'` (default), `'default'` or a list such as `['mode=dark']` |
| `assertContrast(manifest, pairs)`              | The results, or throws listing every failure                                                                                |
| `readManifest(path)`                           | The parsed `tokens.json`                                                                                                    |
| `parseColour(value)`                           | `[r, g, b, alpha]`                                                                                                          |
