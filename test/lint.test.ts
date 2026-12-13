import { join } from 'node:path';
import postcss from 'postcss';
import stylelint from 'stylelint';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from '../src/index.ts';
import { postcssPreset } from '../src/postcss.ts';
import { stylelintConfig } from '../src/stylelint.ts';
import { starterCopy } from './helpers.ts';

let dir: string;
let done: () => Promise<void>;
beforeAll(async () => {
	const copy = await starterCopy();
	({ dir, done } = copy);
	await build(copy.config);
});
afterAll(() => done());

const lint = async (code: string) => {
	const config = stylelintConfig({ root: dir });
	const { results } = await stylelint.lint({ code, config, codeFilename: join(dir, 'a.css') });
	return results[0]?.warnings.map((w) => w.rule) ?? [];
};

describe('the stylelint config', () => {
	it('passes CSS that only uses tokens', async () => {
		expect(
			await lint(`.a {
	color: var(--color-text-default);
	padding: var(--spacing-4) 0;
	font: var(--type-body);
	border-radius: var(--radius-control);
}
@media (--sm) {
	.a { gap: var(--spacing-2); }
}
`),
		).toEqual([]);
	});

	it('refuses raw values, private base tokens, unknown variables and raw media queries', async () => {
		const rules = await lint(`.a {
	color: #fff;
	background: var(--color-grey-900);
	margin: 13px;
	border-color: var(--color-nope);
}
@media (max-width: 600px) {
	.a { opacity: 0.4; }
}
`);
		expect(rules).toEqual(
			expect.arrayContaining([
				'color-no-hex',
				'declaration-property-value-disallowed-list',
				'scale-unlimited/declaration-strict-value',
				'csstools/value-no-unknown-custom-properties',
				'media-feature-name-disallowed-list',
			]),
		);
	});

	it('explains when the manifest is missing', () => {
		expect(() => stylelintConfig({ root: '/nowhere' })).toThrow(/Run deckle build first/);
	});
});

describe('the postcss preset', () => {
	it('expands custom media from the built tokens', async () => {
		const result = await postcss(postcssPreset({ root: dir }).plugins).process('@media (--sm) { a { b: c } }', {
			from: undefined,
		});
		expect(result.css).toContain('@media (max-width: 640px)');
	});
});
