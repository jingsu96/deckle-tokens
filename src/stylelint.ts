import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Manifest } from './build.ts';

export interface StylelintOptions {
	readonly manifest?: string;
	readonly css?: string;
	readonly root?: string;
	readonly privateTypes?: readonly string[];
	readonly strictProperties?: readonly string[];
	readonly allowedMedia?: readonly string[];
	readonly ignoreFiles?: readonly string[];
	readonly strict?: boolean;
}

export const KEYWORDS = [
	'0',
	'auto',
	'inherit',
	'initial',
	'unset',
	'revert',
	'none',
	'normal',
	'transparent',
	'currentColor',
	'currentcolor',
];

export const STRICT_PROPERTIES = [
	'/color$/',
	'fill',
	'stroke',
	'font-family',
	'font-size',
	'font-weight',
	'line-height',
	'letter-spacing',
	'z-index',
	'box-shadow',
	'/^border(-(top|right|bottom|left))?(-(start|end))?-(left|right)?-?radius$/',
	'/^border(-(top|right|bottom|left|inline|block))?(-(start|end))?-width$/',
	'outline-width',
	'/^(margin|padding)(-(top|right|bottom|left|inline|block))?(-(start|end))?$/',
	'/^(gap|row-gap|column-gap)$/',
	'/^(transition|animation)-(duration|timing-function)$/',
	'opacity',
];

const MEDIA_FEATURES = ['width', 'min-width', 'max-width', 'hover', 'pointer', 'prefers-reduced-motion'];

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function stylelintConfig(options: StylelintOptions = {}): Record<string, unknown> {
	const root = options.root ?? process.cwd();
	const manifestPath = resolve(root, options.manifest ?? 'dist/tokens.json');
	const cssPath = resolve(root, options.css ?? manifestPath.replace(/tokens\.json$/, 'tokens.css'));
	let manifest: Manifest;
	try {
		manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Manifest;
	} catch {
		throw new Error(`Couldn’t read ${manifestPath}. Run deckle build first.`);
	}
	const privateTypes = options.privateTypes ?? ['color', 'fontFamily'];
	const privateVars = manifest.tokens
		.filter((t) => t.tier === 'base' && privateTypes.includes(t.type))
		.map((t) => escapeRegex(t.css.replace(/^--/, '')));
	const example = (type: string) =>
		manifest.tokens.find((t) => t.tier === 'semantic' && t.type === type)?.css ?? `--${type}`;
	const mediaNames = Object.keys(manifest.media ?? {}).map((n) => `--${n}`);
	const rules: Record<string, unknown> = {
		'color-no-hex': [true, { message: `Use a colour token, such as var(${example('color')})` }],
		'color-named': ['never', { message: `Use a colour token, such as var(${example('color')})` }],
		'function-disallowed-list': [
			['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'oklch', 'oklab', 'lab', 'lch', 'color'],
			{ message: 'Use a colour token' },
		],
		'csstools/value-no-unknown-custom-properties': [true, { importFrom: [cssPath] }],
		'scale-unlimited/declaration-strict-value': [
			[...(options.strictProperties ?? STRICT_PROPERTIES)],
			{
				expandShorthand: true,
				disableFix: true,
				ignoreValues: {
					'': KEYWORDS,
					'line-height': [...KEYWORDS, '1'],
					opacity: [...KEYWORDS, '1'],
					'/(transition|animation)-timing-function/': [...KEYWORDS, 'linear', '/^steps\\(/'],
					'/(transition|animation)-duration/': [...KEYWORDS, '0s', '0ms'],
				},
				message: 'Use a token for ${property}: found ${value}',
			},
		],
	};
	if (privateVars.length)
		rules['declaration-property-value-disallowed-list'] = [
			{ '/.*/': [new RegExp(`var\\(--(${privateVars.join('|')})\\)`)] },
			{ message: 'Base tokens are private: use a semantic token instead' },
		];
	if (mediaNames.length)
		rules['media-feature-name-disallowed-list'] = [
			[...(options.allowedMedia ? MEDIA_FEATURES.filter((f) => !options.allowedMedia?.includes(f)) : MEDIA_FEATURES)],
			{ message: `Use a custom media name: ${mediaNames.join(', ')}` },
		];
	return {
		plugins: ['stylelint-declaration-strict-value', 'stylelint-value-no-unknown-custom-properties'],
		ignoreFiles: [...(options.ignoreFiles ?? ['**/node_modules/**', '**/dist/**', '**/build/**'])],
		rules,
	};
}

export default stylelintConfig;
