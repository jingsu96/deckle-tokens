import { describe, expect, it } from 'vitest';
import { build, matchPath, TokenError } from '../src/index.ts';
import { fixture } from './helpers.ts';

describe('tier rules', () => {
	it('lists every broken rule at once', async () => {
		const error = await build(fixture('invalid'), { write: false }).catch((e: unknown) => e);
		expect(error).toBeInstanceOf(TokenError);
		expect((error as TokenError).problems).toEqual([
			'color.also-ink is a base token, so it can’t point at {color.ink}',
			'color.text needs a $description: say what it is for',
			'badge.text is a component colour, so it must use a semantic colour, not {color.ink}',
		]);
	});

	it('lets each rule be turned off', async () => {
		const config = fixture('invalid', {
			rules: { baseReferences: 'off', componentColors: 'off', descriptions: 'off' },
		});
		await expect(build(config, { write: false })).resolves.toBeTruthy();
	});

	it('maps tiers from set names', async () => {
		const config = fixture('invalid', {
			tiers: { base: 'nothing', component: 'nothing-either' },
			rules: { descriptions: 'off' },
		});
		const { entries } = await build(config, { write: false });
		expect(new Set(entries.map((e) => e.tier))).toEqual(new Set(['semantic']));
	});

	it('fails the build when a contrast pair is too low', async () => {
		const config = fixture('features', {
			contrast: [{ fg: 'color.veil', bg: 'color.ink', min: 4.5 }],
			rules: { descriptions: 'off' },
		});
		await expect(build(config, { write: false })).rejects.toThrow(/color\.veil on color\.ink is 1\.1:1, needs 4\.5:1/);
	});

	it('refuses a resolver that isn’t DTCG 2025.10', async () => {
		await expect(build({ resolver: 'test/fixtures/none.json' }, { write: false })).rejects.toThrow(
			/Couldn’t read the resolver/,
		);
	});
});

describe('path patterns', () => {
	it('matches one segment with * and any number with **', () => {
		expect(matchPath('spacing.*', ['spacing', '4'])).toBe(true);
		expect(matchPath('spacing.*', ['spacing', 'x', '4'])).toBe(false);
		expect(matchPath('spacing.**', ['spacing', 'x', '4'])).toBe(true);
		expect(matchPath('**.size', ['type', 'body', 'size'])).toBe(true);
		expect(matchPath('type.*.size', ['type', 'body', 'leading'])).toBe(false);
	});
});
