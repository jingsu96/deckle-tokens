import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { codeSide, fromPaper, paperPull, paperPush, paperStatus, type ResolvedConfig } from '../src/index.ts';
import { FakePaper, starterCopy } from './helpers.ts';

let config: ResolvedConfig;
let dir: string;
let done: () => Promise<void>;
let paper: FakePaper;
beforeEach(async () => {
	({ config, dir, done } = await starterCopy());
	paper = new FakePaper();
});
afterEach(() => done());

const json = async (path: string) => JSON.parse(await readFile(join(dir, path), 'utf8'));

describe('a first push', () => {
	it('creates every syncable token, base tokens first, and writes the lock', async () => {
		const before = await paperStatus(config, paper);
		expect(before.steps.every((s) => s.kind === 'code-new')).toBe(true);
		const pushed = await paperPush(config, paper);
		expect(pushed.ok).toBe(true);
		const created = paper.calls[0]?.tokens as { name: string }[];
		expect(created.findIndex((t) => t.name === '--color-grey-900')).toBeLessThan(
			created.findIndex((t) => t.name === '--color-text-default'),
		);
		expect(paper.tokens.find((t) => t.name === '--color-text-default')).toMatchObject({
			type: 'color',
			value: 'var(--color-grey-900)',
			description: 'Body text and headings',
		});
		expect(paper.tokens.some((t) => t.name.startsWith('--button-'))).toBe(false);
		const lock = await json('paper.lock.json');
		expect(Object.keys(lock.tokens)).toHaveLength(paper.tokens.length);
		const after = await paperStatus(config, paper);
		expect(after.steps.every((s) => s.kind === 'same')).toBe(true);
		expect(after.text).toMatch(/^\d+ tokens match\.$/);
	});

	it('reports tokens Paper refused', async () => {
		paper.refuse.add('--color-accent');
		await expect(paperPush(config, paper)).rejects.toThrow(/Paper refused some tokens:\n {2}--color-accent: no/);
	});

	it('needs a Paper file id', async () => {
		await expect(paperStatus({ ...config, paper: { ...config.paper, file: '' } }, paper)).rejects.toThrow(
			/paper\.file/,
		);
	});
});

describe('after a sync', () => {
	beforeEach(async () => {
		await paperPush(config, paper);
	});

	it('pulls a value and description changed in Paper into the right file', async () => {
		paper.set('--color-grey-600', '#5A5D66', 'Muted grey');
		const status = await paperStatus(config, paper);
		expect(status.text).toContain('Changed in Paper (pull): 1');
		const pulled = await paperPull(config, paper);
		expect(pulled.pulled).toEqual(['--color-grey-600']);
		const base = await json('tokens/base/color.tokens.json');
		expect(base.color.grey['600'].$value.hex).toBe('#5a5d66');
		expect(base.color.grey['600'].$description).toBe('Muted grey');
		expect((await paperStatus(config, paper)).steps.every((s) => s.kind === 'same')).toBe(true);
	});

	it('pulls a token made in Paper into the inbox and adds it to the resolver', async () => {
		paper.tokens.push({ name: '--text-hero', type: 'fontSize', value: '56px' });
		await paperPull(config, paper);
		const inbox = await json('tokens/semantic/from-paper.tokens.json');
		expect(inbox['text-hero']).toMatchObject({
			$type: 'dimension',
			$value: { value: 56, unit: 'px' },
			$extensions: { 'com.example.tokens': { paper: 'fontSize' } },
		});
		const resolver = await json('tokens/tokens.resolver.json');
		expect(resolver.sets.semantic.sources).toContainEqual({ $ref: 'semantic/from-paper.tokens.json' });
		const next = await paperStatus(config, paper);
		expect(next.steps.filter((s) => s.kind !== 'same')).toEqual([
			expect.objectContaining({ kind: 'code-changed', name: '--text-hero' }),
		]);
		await paperPush(config, paper);
		expect(paper.tokens.find((t) => t.name === '--text-hero')?.description).toMatch(/^Made in Paper/);
		expect((await paperStatus(config, paper)).steps.every((s) => s.kind === 'same')).toBe(true);
	});

	it('won’t push over a change made in Paper, unless forced', async () => {
		paper.set('--color-accent', '#FF0000');
		const refused = await paperPush(config, paper);
		expect(refused.ok).toBe(false);
		expect(refused.text).toContain('Run pull first');
		const forced = await paperPush(config, paper, { force: true });
		expect(forced.ok).toBe(true);
		expect(paper.tokens.find((t) => t.name === '--color-accent')?.value).toBe('var(--color-indigo-600)');
	});

	it('keeps unpushed code changes when pulling', async () => {
		const color = await json('tokens/semantic/color.tokens.json');
		color.color.text.muted.$value = '{color.grey.700}';
		await writeFile(join(dir, 'tokens/semantic/color.tokens.json'), JSON.stringify(color));
		paper.set('--spacing-1', '5px');
		const pulled = await paperPull(config, paper);
		expect(pulled.pulled).toEqual(['--spacing-1']);
		const status = await paperStatus(config, paper);
		expect(status.steps.filter((s) => s.kind !== 'same').map((s) => [s.kind, s.name])).toEqual([
			['code-changed', '--color-text-muted'],
		]);
	});

	it('stops a pull when both sides changed the same token', async () => {
		paper.set('--spacing-4', '18px');
		const lock = await json('paper.lock.json');
		lock.tokens['--spacing-4'].value = '15px';
		await writeFile(join(dir, 'paper.lock.json'), JSON.stringify(lock));
		const pulled = await paperPull(config, paper);
		expect(pulled.ok).toBe(false);
		expect(pulled.text).toContain('Changed on both sides');
	});

	it('removes tokens deleted in code and reports tokens deleted in Paper', async () => {
		const color = await json('tokens/base/color.tokens.json');
		delete color.color.indigo['300'];
		await writeFile(join(dir, 'tokens/base/color.tokens.json'), JSON.stringify(color));
		paper.tokens = paper.tokens.filter((t) => t.name !== '--radius-full');
		const status = await paperStatus(config, paper);
		expect(status.steps.find((s) => s.name === '--color-indigo-300')?.kind).toBe('code-deleted');
		await paperPush(config, paper);
		expect(paper.tokens.some((t) => t.name === '--color-indigo-300')).toBe(false);
		const pulled = await paperPull(config, paper);
		expect(pulled.deleted).toEqual(['--radius-full']);
	});

	it('renames old names in Paper so bound designs stay bound', async () => {
		const t = paper.tokens.find((x) => x.name === '--color-accent');
		if (t) Object.assign(t, { name: '--color-brand' });
		const renamed = { ...config, paper: { ...config.paper, renamed: { '--color-brand': '--color-accent' } } };
		await rm(join(dir, 'paper.lock.json'));
		const status = await paperStatus(renamed, paper);
		expect(status.text).toContain('--color-brand → --color-accent');
		await paperPush(renamed, paper);
		expect(paper.tokens.some((x) => x.name === '--color-brand')).toBe(false);
		expect(paper.tokens.some((x) => x.name === '--color-accent')).toBe(true);
	});
});

describe('reading Paper values', () => {
	const byCss = new Map([{ css: '--color-ink', path: 'color.ink', type: 'color' }].map((e) => [e.css, e as never]));
	it('turns Paper values into DTCG', () => {
		expect(fromPaper('color', 'var(--color-ink)', byCss)).toEqual({ $type: 'color', $value: '{color.ink}' });
		expect(fromPaper('color', '#FF000080', byCss).$value).toMatchObject({ alpha: 0.502, hex: '#ff0000' });
		expect(fromPaper('letterSpacing', '-0.02em', byCss)).toEqual({ $type: 'number', $value: -0.02, unit: 'em' });
		expect(fromPaper('lineHeight', '1.5', byCss)).toEqual({ $type: 'number', $value: 1.5 });
		expect(fromPaper('spacing', '1.5rem', byCss)).toEqual({ $type: 'dimension', $value: { value: 1.5, unit: 'rem' } });
		expect(fromPaper('fontFamily', '"Inter", sans-serif', byCss).$value).toEqual(['Inter', 'sans-serif']);
		expect(() => fromPaper('color', 'oklch(0.5 0.1 200)', byCss)).toThrow(/use hex/);
		expect(() => fromPaper('color', 'var(--nope)', byCss)).toThrow(/doesn’t have/);
	});

	it('only offers Paper the tokens it can hold', () => {
		const side = codeSide([
			{
				path: 'a',
				css: '--a',
				type: 'color',
				tier: 'base',
				value: '#fff',
				resolved: '#fff',
				themeable: false,
				paper: { type: 'color', value: '#fff' },
			},
			{ path: 'b', css: '--b', type: 'shadow', tier: 'base', value: 'x', resolved: 'x', themeable: false },
		]);
		expect([...side.keys()]).toEqual(['--a']);
		expect(side.get('--a')?.value).toBe('#FFFFFF');
	});
});
