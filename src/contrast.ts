import { readFileSync } from 'node:fs';
import type { ContrastPair } from './config.ts';

export type Rgba = readonly [number, number, number, number];

export interface ContrastSource {
	readonly tokens: readonly { readonly path: string; readonly resolved: string }[];
	readonly contextValues?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export interface ContrastResult {
	readonly fg: string;
	readonly bg: string;
	readonly context: string | null;
	readonly min: number;
	readonly ratio: number;
	readonly pass: boolean;
	readonly label: string;
}

export interface ContrastOptions {
	readonly contexts?: 'all' | 'default' | readonly string[];
}

export function parseColour(value: string): Rgba {
	const v = value.trim().toLowerCase();
	if (v === 'transparent') return [0, 0, 0, 0];
	const hex = /^#([0-9a-f]{3,8})$/.exec(v)?.[1];
	if (hex && [3, 4, 6, 8].includes(hex.length)) {
		const long = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex;
		const [r, g, b, a] = [0, 2, 4, 6].map((i) => Number.parseInt(long.slice(i, i + 2) || 'ff', 16));
		return [r ?? 0, g ?? 0, b ?? 0, (a ?? 255) / 255];
	}
	const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[/,]\s*([\d.]+)(%?))?\s*\)$/.exec(v);
	if (m) {
		const alpha = m[4] === undefined ? 1 : Number(m[4]) / (m[5] ? 100 : 1);
		return [Number(m[1]), Number(m[2]), Number(m[3]), alpha];
	}
	throw new Error(`Can’t read colour ${value}: contrast needs hex or rgb() values`);
}

export const over = (top: Rgba, under: Rgba): Rgba => {
	const [r, g, b] = [0, 1, 2].map((i) => (top[i] as number) * top[3] + (under[i] as number) * (1 - top[3]));
	return [r as number, g as number, b as number, 1];
};

export function luminance(c: Rgba): number {
	const [r, g, b] = c.slice(0, 3).map((v) => {
		const s = v / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	}) as [number, number, number];
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fg: string, bg: string, backdrop = '#ffffff'): number {
	const back = over(parseColour(bg), parseColour(backdrop));
	const a = luminance(over(parseColour(fg), back));
	const b = luminance(back);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function readManifest(path: string | URL = 'dist/tokens.json'): ContrastSource {
	return JSON.parse(readFileSync(path, 'utf8')) as ContrastSource;
}

const round = (n: number) => Math.floor(n * 100) / 100;

export function checkContrast(
	source: ContrastSource,
	pairs: readonly ContrastPair[],
	options: ContrastOptions = {},
): ContrastResult[] {
	const base = new Map(source.tokens.map((t) => [t.path, t.resolved]));
	const all = Object.keys(source.contextValues ?? {});
	const wanted = options.contexts ?? 'all';
	const contexts: (string | null)[] =
		wanted === 'default' ? [null] : wanted === 'all' ? [null, ...all] : [null, ...wanted];
	const results: ContrastResult[] = [];
	for (const context of contexts) {
		const scoped = context ? (source.contextValues?.[context] ?? {}) : {};
		const value = (path: string) => {
			const v = scoped[path] ?? base.get(path);
			if (v === undefined) throw new Error(`Contrast pair names ${path}, which isn’t a token`);
			return v;
		};
		for (const pair of pairs) {
			const backs = typeof pair.bg === 'string' ? [pair.bg] : pair.bg;
			for (const bg of backs) {
				if (context && !(pair.fg in scoped) && !(bg in scoped)) continue;
				const ratio = contrastRatio(value(pair.fg), value(bg));
				const pass = ratio >= pair.min;
				const where = context ? ` (${context})` : '';
				results.push({
					fg: pair.fg,
					bg,
					context,
					min: pair.min,
					ratio,
					pass,
					label: `${pair.fg} on ${bg}${where} is ${round(ratio)}:1${pass ? '' : `, needs ${pair.min}:1`}`,
				});
			}
		}
	}
	return results;
}

export function assertContrast(
	source: ContrastSource,
	pairs: readonly ContrastPair[],
	options: ContrastOptions = {},
): ContrastResult[] {
	const results = checkContrast(source, pairs, options);
	const failed = results.filter((r) => !r.pass);
	if (failed.length) throw new Error(`Contrast too low:\n${failed.map((r) => `  ${r.label}`).join('\n')}`);
	return results;
}
