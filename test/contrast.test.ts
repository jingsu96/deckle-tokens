import { describe, expect, it } from 'vitest';
import { assertContrast, build, checkContrast, contrastRatio, parseColour } from '../src/index.ts';
import { starterCopy } from './helpers.ts';

describe('colour maths', () => {
	it('reads hex and rgb() colours', () => {
		expect(parseColour('#fff')).toEqual([255, 255, 255, 1]);
		expect(parseColour('#00000080')[3]).toBeCloseTo(0.502, 3);
		expect(parseColour('rgb(15 16 18 / 12%)')).toEqual([15, 16, 18, 0.12]);
		expect(parseColour('rgba(1, 2, 3, 0.5)')).toEqual([1, 2, 3, 0.5]);
		expect(parseColour('transparent')).toEqual([0, 0, 0, 0]);
		expect(() => parseColour('oklch(0.5 0.1 200)')).toThrow(/hex or rgb/);
	});

	it('works out WCAG ratios, mixing translucent ink into its background', () => {
		expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
		expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
		expect(contrastRatio('rgb(0 0 0 / 50%)', '#ffffff')).toBeCloseTo(contrastRatio('#808080', '#ffffff'), 1);
	});
});

const copy = await starterCopy();
const { manifest } = await build({ ...copy.config, contrast: [] }, { write: false });
await copy.done();
const results = checkContrast(manifest, copy.config.contrast);

describe('the starter’s contrast pairs', () => {
	it('checks the default and every context', () => {
		expect(new Set(results.map((r) => r.context))).toEqual(new Set([null, 'mode=dark']));
	});

	for (const r of results)
		it(r.label, () => {
			expect(r.ratio).toBeGreaterThanOrEqual(r.min);
		});

	it('can check only the default context, and throw on failures', () => {
		expect(
			checkContrast(manifest, copy.config.contrast, { contexts: 'default' }).every((r) => r.context === null),
		).toBe(true);
		expect(() => assertContrast(manifest, [{ fg: 'color.text.muted', bg: 'color.surface.default', min: 21 }])).toThrow(
			/Contrast too low:\n {2}color\.text\.muted on color\.surface\.default is/,
		);
	});
});
