import { beforeAll, describe, expect, it } from 'vitest';
import { type BuildResult, build } from '../src/index.ts';
import { fixture } from './helpers.ts';

let r: BuildResult;
beforeAll(async () => {
	r = await build(
		fixture('features', {
			extension: 'org.example',
			prefix: 'ds-',
			themeable: false,
			modifiers: { medium: { attribute: 'data-print' } },
			rules: { descriptions: 'off' },
			paper: {
				types: [
					{ match: 'space.icon', type: 'radius' },
					{ match: 'space.gutter', type: false },
				],
			},
		}),
		{ write: false },
	);
});
const at = (path: string) => r.entries.find((e) => e.path === path);

describe('more token types and options', () => {
	it('prefixes every variable', () => {
		expect(r.entries.every((e) => e.css.startsWith('--ds-'))).toBe(true);
	});

	it('writes colours with alpha, transparency and a hex fallback outside sRGB', () => {
		expect(at('color.veil')?.value).toBe('rgb(0 0 0 / 50%)');
		expect(at('color.clear')?.value).toBe('transparent');
		expect(at('color.wide-gamut')?.value).toBe('#ff0000');
		expect(at('color.veil')?.paper).toEqual({ type: 'color', value: '#00000080' });
	});

	it('writes border, transition and layered shadow values', () => {
		expect(at('line.hair')?.value).toBe('1px solid var(--ds-color-ink)');
		expect(at('move.in')?.value).toBe('200ms cubic-bezier(0.2, 0, 0, 1) 0');
		expect(at('lift')?.value).toBe('0 1px 2px 0 var(--ds-color-veil), inset 0 4px 8px -2px var(--ds-color-veil)');
	});

	it('scales a number by another token', () => {
		expect(at('tracking.tight')?.value).toBe('calc(-0.02em * var(--ds-tightness))');
	});

	it('leaves out the theme block when themeable is off', () => {
		expect(r.css).not.toContain('[data-theme]');
		expect(at('tightness')?.scoped).toBeUndefined();
	});

	it('uses the configured attribute for a modifier', () => {
		expect(r.css).toContain('[data-print="print"] {\n\t--ds-color-paper: #ffffff;');
		expect(r.manifest.modifiers.medium).toEqual({
			attribute: 'data-print',
			default: 'screen',
			contexts: ['screen', 'print'],
		});
	});

	it('follows Paper type rules and per-token overrides', () => {
		expect(at('space.icon')?.paper).toEqual({ type: 'radius', value: '18px' });
		expect(at('space.gutter')?.paper).toBeUndefined();
		expect(at('size.hidden')?.paper).toBeUndefined();
		expect(at('gap')?.paper).toEqual({ type: 'spacing', value: '6px' });
		expect(at('weight.body')?.paper).toEqual({ type: 'fontWeight', value: 400 });
	});
});
