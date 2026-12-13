import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type BuildResult, build, type Entry, OUTPUT_FILES } from '../src/index.ts';
import { starterCopy } from './helpers.ts';

let result: BuildResult;
let css: string;
let dir: string;
let done: () => Promise<void>;
beforeAll(async () => {
	const copy = await starterCopy();
	({ dir, done } = copy);
	result = await build(copy.config);
	css = await readFile(join(dir, 'dist/tokens.css'), 'utf8');
});
afterAll(() => done());

const entry = (path: string): Entry => {
	const e = result.entries.find((x) => x.path === path);
	if (!e) throw new Error(`no token ${path}`);
	return e;
};

describe('building the starter', () => {
	it('writes every output file', async () => {
		for (const name of OUTPUT_FILES) await expect(readFile(join(dir, 'dist', name), 'utf8')).resolves.toBeTruthy();
	});

	it('defines every variable it uses', () => {
		const defined = new Set([...css.matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]));
		const used = new Set([...css.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]));
		expect([...used].filter((v) => !defined.has(v))).toEqual([]);
	});

	it('keeps references as var() and resolves them in the manifest', () => {
		expect(entry('color.text.default')).toMatchObject({
			value: 'var(--color-grey-900)',
			resolved: '#18191c',
			tier: 'semantic',
		});
		expect(entry('shadow.sm').value).toBe('0 1px 3px 0 rgb(15 16 18 / 12%)');
		expect(entry('ease.out').value).toBe('cubic-bezier(0.2, 0, 0, 1)');
		expect(entry('font.serif').value).toBe('"Source Serif 4", Georgia, serif');
		expect(entry('type.heading.tracking').value).toBe('-0.01em');
	});

	it('declares tokens that follow a themeable token again under the theme selector', () => {
		const theme = css.slice(css.indexOf('[data-theme] {'), css.indexOf('}', css.indexOf('[data-theme] {')));
		for (const name of ['--color-action-primary', '--button-background', '--type-heading-family', '--type-title'])
			expect(theme).toContain(`${name}:`);
		expect(theme).not.toContain('--color-accent:');
		expect(entry('button.radius').scoped).toBe('[data-theme]');
	});

	it('writes a block for each modifier context, then one for its dependents', () => {
		expect(css).toMatch(/\[data-mode="dark"\] \{\n\t--color-surface-default: var\(--color-grey-950\);/);
		const any = css.slice(css.indexOf('[data-mode] {'));
		expect(any).toContain('--button-background: var(--color-action-primary);');
		expect(any).toContain('--card-background: var(--color-surface-raised);');
	});

	it('records resolved values for each context', () => {
		const dark = result.manifest.contextValues['mode=dark'];
		expect(dark?.['color.surface.default']).toBe('#0f1012');
		expect(dark?.['button.background']).toBe('#818cf8');
	});

	it('marks the themeable tokens', () => {
		expect(result.entries.filter((e) => e.themeable).map((e) => e.css)).toEqual([
			'--color-accent',
			'--radius-control',
			'--font-heading',
		]);
	});

	it('adds a font shorthand for each type role', () => {
		expect(entry('type.body')).toMatchObject({
			tier: 'derived',
			value: 'var(--type-body-weight) var(--type-body-size)/var(--type-body-leading) var(--type-body-family)',
			resolved: '400 16px/24px Inter, system-ui, sans-serif',
		});
	});

	it('decides what Paper can hold', () => {
		expect(result.entries.filter((e) => e.tier === 'component' && e.paper)).toEqual([]);
		expect(entry('color.text.default').paper).toEqual({ type: 'color', value: 'var(--color-grey-900)' });
		expect(entry('color.grey.900').paper).toEqual({ type: 'color', value: '#18191C' });
		expect(entry('spacing.4').paper).toEqual({ type: 'spacing', value: '16px' });
		expect(entry('type.body.size').paper).toEqual({ type: 'fontSize', value: 'var(--text-base)' });
		expect(entry('type.body.leading').paper).toEqual({ type: 'lineHeight', value: '24px' });
		expect(entry('type.title.tracking').paper).toEqual({ type: 'letterSpacing', value: '-0.02em' });
		expect(entry('opacity.50').paper).toEqual({ type: 'opacity', value: 0.5 });
		expect(entry('font-weight.bold').paper).toEqual({ type: 'fontWeight', value: 700 });
		for (const path of ['shadow.sm', 'duration.fast', 'ease.out', 'layer.overlay', 'motion.quick'])
			expect(entry(path).paper).toBeUndefined();
	});

	it('writes custom media from tokens and functions', async () => {
		const media = await readFile(join(dir, 'dist/media.css'), 'utf8');
		expect(media).toContain('@custom-media --sm (max-width: 640px);');
		expect(media).toContain('@custom-media --above-md (min-width: 769px);');
	});

	it('writes typed JavaScript', async () => {
		const js = await import(join(dir, 'dist/tokens.js'));
		expect(js.token('color.accent')).toBe('var(--color-accent)');
		expect(js.contexts).toEqual({ mode: ['light', 'dark'] });
		const dts = await readFile(join(dir, 'dist/tokens.d.ts'), 'utf8');
		expect(dts).toContain('export type ThemeableVar = "--color-accent" | "--radius-control" | "--font-heading";');
		expect(dts).toContain('export type MediaName = "--sm" | "--md" | "--lg" | "--above-md"');
	});

	it('can build without writing', async () => {
		const copy = await starterCopy();
		const r = await build(copy.config, { write: false });
		expect(r.css).toBe(css);
		await expect(readFile(join(copy.dir, 'dist/tokens.css'))).rejects.toThrow();
		await copy.done();
	});
});
