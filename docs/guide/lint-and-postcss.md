# Lint and PostCSS

## stylelint

`deckle-tokens/stylelint` builds a stylelint config from `dist/tokens.json`, so the rules always match your tokens.

Install stylelint and its two plugins:

```bash
npm install --save-dev stylelint stylelint-declaration-strict-value stylelint-value-no-unknown-custom-properties
```

```js
// stylelint.config.js
import { stylelintConfig } from 'deckle-tokens/stylelint';

export default stylelintConfig();
```

Build the tokens before linting. The config:

- refuses hex, named, `rgb()`, `hsl()`, `oklch()` and other raw colours;
- requires tokens for colours, font families, sizes, weights, line heights, letter spacing, margins, padding, gaps, corners, line widths, shadows, durations, easing, opacity and z-index. `0`, `auto`, `none`, `inherit`, `transparent` and `currentColor` are fine, and so is `calc()` made from tokens;
- refuses `var()` names that aren’t tokens, using `dist/tokens.css`;
- refuses base colours and font families, which are private: use a semantic token;
- refuses raw `width`, `hover`, `pointer` and `prefers-reduced-motion` media features when you have custom media names, and lists them in the message.

Messages name a real token from your set, such as `Use a colour token, such as var(--color-surface-default)`.

### Options

```js
export default stylelintConfig({
	manifest: 'packages/tokens/dist/tokens.json',
	privateTypes: ['color', 'fontFamily', 'dimension'],
	allowedMedia: ['hover'],
	ignoreFiles: ['**/legacy/**'],
});
```

| Option             | Default                         | Meaning                                         |
| ------------------ | ------------------------------- | ----------------------------------------------- |
| `manifest`         | `dist/tokens.json`              | Where the manifest is, from `root`              |
| `css`              | beside the manifest             | The CSS file for known variable names           |
| `root`             | `process.cwd()`                 | Where paths start                               |
| `privateTypes`     | `['color', 'fontFamily']`       | Base tokens of these types can’t be used in CSS |
| `strictProperties` | `STRICT_PROPERTIES`             | Properties that must use tokens                 |
| `allowedMedia`     | none                            | Media features to allow after all               |
| `ignoreFiles`      | `node_modules`, `dist`, `build` | Globs stylelint skips                           |

The result is a plain object, so spread it and add your own rules.

## PostCSS

`deckle-tokens/postcss` makes `@media (--sm)` work by reading `dist/media.css`:

```bash
npm install --save-dev postcss postcss-custom-media @csstools/postcss-global-data
```

```js
// postcss.config.js
import { postcssPreset } from 'deckle-tokens/postcss';

export default postcssPreset();
```

```js
export default postcssPreset({
	media: 'packages/tokens/dist/media.css',
	plugins: [autoprefixer()],
});
```
