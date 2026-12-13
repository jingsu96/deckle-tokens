import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { build, type Entry, type Resolver } from '../build.ts';
import type { ResolvedConfig } from '../config.ts';
import { blocksPull, blocksPush, type Kept, norm, plan, type Side, type Step } from '../sync.ts';
import { type PaperClient, type PaperToken, refusals } from './client.ts';

export { connectPaper, type PaperClient, type PaperToken, type PaperTokenEdit } from './client.ts';

export interface Lock {
	readonly file: string;
	readonly hash: string;
	readonly tokens: Record<string, Kept>;
}

export interface SyncReport {
	readonly ok: boolean;
	readonly steps: readonly Step[];
	readonly text: string;
}

const readJson = async <T>(path: string, fallback: T): Promise<T> =>
	existsSync(path) ? (JSON.parse(await readFile(path, 'utf8')) as T) : fallback;
const writeJson = (path: string, data: unknown) => writeFile(path, `${JSON.stringify(data, null, '\t')}\n`);

export function codeSide(entries: readonly Entry[]): Side {
	return new Map(
		entries
			.filter((e) => e.paper)
			.map((e) => [
				e.css,
				{
					type: e.paper?.type ?? '',
					value: norm(e.paper?.value ?? ''),
					...(e.description ? { description: e.description } : {}),
				},
			]),
	);
}

export function paperSide(tokens: readonly PaperToken[]): Side {
	return new Map(
		tokens.map((t) => [
			t.name,
			{ type: t.type, value: norm(t.value), ...(t.description ? { description: t.description } : {}) },
		]),
	);
}

type Of<K extends Step['kind']> = Extract<Step, { kind: K }>;
const only = <K extends Step['kind']>(steps: readonly Step[], ...kinds: K[]): Of<K>[] =>
	steps.filter((x): x is Of<K> => (kinds as string[]).includes(x.kind));

const RANK: Record<string, number> = { base: 0, semantic: 1, component: 2, derived: 3 };
function inOrder<T extends { name: string }>(items: T[], entries: readonly Entry[]) {
	const at = new Map<string, readonly [number, number]>(entries.map((e, i) => [e.css, [RANK[e.tier] ?? 9, i]]));
	return items.sort((a, b) => {
		const [x, i] = at.get(a.name) ?? [9, 0];
		const [y, j] = at.get(b.name) ?? [9, 0];
		return x - y || i - j;
	});
}

const show = (k: Kept) => `${k.value}${k.description ? ` (“${k.description}”)` : ''}`;

export function describe(steps: readonly Step[]): string {
	const groups: Record<string, string[]> = {};
	const add = (title: string, line: string) => {
		groups[title] ??= [];
		groups[title].push(line);
	};
	for (const s of steps) {
		if (s.kind === 'rename') add('To rename in Paper (push)', `${s.from} → ${s.name}, ${show(s.code)}`);
		if (s.kind === 'code-new') add('New in code (push adds them to Paper)', `${s.name}: ${show(s.code)}`);
		if (s.kind === 'code-changed') add('Changed in code (push)', `${s.name}: ${show(s.paper)} → ${show(s.code)}`);
		if (s.kind === 'code-deleted') add('Deleted in code (push removes them from Paper)', s.name);
		if (s.kind === 'never-synced')
			add(
				'Different, never synced (push takes the code’s value)',
				`${s.name}: Paper ${show(s.paper)}, code ${show(s.code)}`,
			);
		if (s.kind === 'paper-new') add('New in Paper (pull brings them into code)', `${s.name}: ${show(s.paper)}`);
		if (s.kind === 'paper-changed') add('Changed in Paper (pull)', `${s.name}: ${show(s.code)} → ${show(s.paper)}`);
		if (s.kind === 'paper-deleted') add('Deleted in Paper (pull reports them; delete them in code yourself)', s.name);
		if (s.kind === 'conflict')
			add(
				'Changed on both sides (decide, then edit one side)',
				`${s.name}: last synced ${show(s.was)}, code ${show(s.code)}, Paper ${show(s.paper)}`,
			);
	}
	const same = steps.filter((s) => s.kind === 'same').length;
	const lines = [`${same} tokens match.`];
	for (const [title, list] of Object.entries(groups))
		lines.push('', `${title}: ${list.length}`, ...list.map((l) => `  ${l}`));
	return lines.join('\n');
}

export interface FromPaper {
	readonly $type: string;
	readonly $value: unknown;
	readonly unit?: string;
}

export function fromPaper(type: string, value: string, byCss: ReadonlyMap<string, Entry>): FromPaper {
	const ref = /^var\((--[a-zA-Z0-9_-]+)\)$/.exec(value)?.[1];
	if (ref) {
		const target = byCss.get(ref);
		if (!target) throw new Error(`Paper points at ${ref}, which the code doesn’t have`);
		return { $type: target.type, $value: `{${target.path}}` };
	}
	if (type === 'color') {
		const h = norm(value).slice(1);
		if (!/^[0-9A-F]{6}([0-9A-F]{2})?$/.test(h)) throw new Error(`Can’t read Paper’s colour ${value}: use hex in Paper`);
		const [r, g, b, a] = [0, 2, 4, 6]
			.map((i) => h.slice(i, i + 2))
			.map((p) => (p ? Number.parseInt(p, 16) : undefined));
		return {
			$type: 'color',
			$value: {
				colorSpace: 'srgb',
				components: [r, g, b].map((v) => Number(((v ?? 0) / 255).toFixed(4))),
				...(a !== undefined ? { alpha: Number((a / 255).toFixed(3)) } : {}),
				hex: `#${h.slice(0, 6).toLowerCase()}`,
			},
		};
	}
	if (type === 'fontWeight') return { $type: 'fontWeight', $value: Number(value) };
	if (type === 'opacity') return { $type: 'number', $value: Number(value) };
	if (type === 'fontFamily')
		return {
			$type: 'fontFamily',
			$value: value
				.split(',')
				.map((f) => f.trim().replace(/^["']|["']$/g, ''))
				.filter(Boolean),
		};
	const bare = /^-?\d+(\.\d+)?$/.test(value);
	if (type === 'letterSpacing' && (bare || value.endsWith('em')) && !value.endsWith('rem'))
		return { $type: 'number', $value: Number.parseFloat(value), unit: 'em' };
	if (type === 'lineHeight' && bare) return { $type: 'number', $value: Number(value) };
	const m = /^(-?\d+(?:\.\d+)?)(px|rem|em)$/.exec(value);
	if (m) return { $type: 'dimension', $value: { value: Number(m[1]), unit: m[2] } };
	throw new Error(`Can’t read Paper’s ${type} value ${value}`);
}

interface Session {
	readonly config: ResolvedConfig;
	readonly client: PaperClient;
	readonly entries: Entry[];
	readonly code: Side;
	readonly paper: Side;
	readonly hash: string;
	readonly lock: Lock;
	readonly steps: Step[];
}

async function open(config: ResolvedConfig, client: PaperClient): Promise<Session> {
	if (!config.paper.file)
		throw new Error('Set paper.file in deckle.config.ts to the Paper file id (or set DECKLE_PAPER_FILE)');
	const { entries } = await build(config);
	const code = codeSide(entries);
	const lock = await readJson<Lock>(config.paper.lock, { file: config.paper.file, hash: '', tokens: {} });
	const { tokens, hash } = await client.getTokens(config.paper.file);
	const paper = paperSide(tokens);
	const steps = plan(code, paper, new Map(Object.entries(lock.tokens)), config.paper.renamed);
	return { config, client, entries, code, paper, hash, lock, steps };
}

async function keepLock(s: Session, side: Side) {
	const { hash } = await s.client.getTokens(s.config.paper.file);
	const tokens = Object.fromEntries([...side].sort(([a], [b]) => a.localeCompare(b)));
	await writeJson(s.config.paper.lock, { file: s.config.paper.file, hash, tokens });
}

export function lockAfterPush(steps: readonly Step[], code: Side, paperAfter: Side, lock: Side): Side {
	const next = new Map<string, Kept>();
	for (const [name] of code) {
		const p = paperAfter.get(name);
		const l = lock.get(name);
		if (p) next.set(name, p);
		else if (l && steps.some((x) => x.name === name && x.kind === 'paper-deleted')) next.set(name, l);
	}
	return next;
}

export function lockAfterPull(steps: readonly Step[], paper: Side, lock: Side, pulled: readonly string[]): Side {
	const next = new Map<string, Kept>(lock);
	for (const step of steps) {
		const p = paper.get(step.name);
		if ((step.kind === 'same' || pulled.includes(step.name)) && p) next.set(step.name, p);
		if (step.kind === 'code-deleted') next.delete(step.name);
	}
	return next;
}

export async function paperStatus(
	config: ResolvedConfig,
	client: PaperClient,
): Promise<SyncReport & { drift: boolean }> {
	const s = await open(config, client);
	const drift = Boolean(s.lock.hash && s.lock.hash !== s.hash);
	const text = describe(s.steps) + (drift ? '\n\nPaper’s tokens changed since the last sync.' : '');
	return { ok: true, steps: s.steps, text, drift };
}

export async function paperPush(
	config: ResolvedConfig,
	client: PaperClient,
	options: { readonly force?: boolean } = {},
): Promise<SyncReport & { sent: number }> {
	const s = await open(config, client);
	const blocked = s.steps.filter(blocksPush);
	if (blocked.length && !options.force)
		return {
			ok: false,
			steps: s.steps,
			sent: 0,
			text: `${describe(blocked)}\n\nPaper has changes the code doesn’t. Run pull first, or push --force to overwrite them.`,
		};
	const renames = only(s.steps, 'rename');
	const updates = options.force
		? only(s.steps, 'code-changed', 'never-synced', 'paper-changed')
		: only(s.steps, 'code-changed', 'never-synced');
	const forcedConflicts = options.force ? only(s.steps, 'conflict') : [];
	const creates = only(s.steps, 'code-new');
	const deletes = only(s.steps, 'code-deleted');
	const results: unknown[] = [];
	const file = config.paper.file;
	if (renames.length)
		results.push(
			...(await client.setTokens(
				file,
				renames.map((x) => ({ name: x.from, newName: x.name })),
			)),
		);
	const toCreate = [
		...creates.map((x) => x.code),
		...forcedConflicts.filter((x) => x.paper.value === '(deleted)').map((x) => x.code),
	];
	const createNames = [
		...creates.map((x) => x.name),
		...forcedConflicts.filter((x) => x.paper.value === '(deleted)').map((x) => x.name),
	];
	if (toCreate.length)
		results.push(
			...(await client.createTokens(
				file,
				inOrder(
					toCreate.map((k, i) => ({
						name: createNames[i] as string,
						type: k.type,
						value: k.value,
						...(k.description ? { description: k.description } : {}),
					})),
					s.entries,
				),
			)),
		);
	const edits = [
		...[...renames, ...updates].map((x) => ({
			name: x.name,
			value: x.code.value,
			description: x.code.description ?? '',
		})),
		...forcedConflicts
			.filter((x) => x.paper.value !== '(deleted)')
			.map((x) =>
				x.code.value === '(deleted)'
					? { name: x.name, delete: true }
					: { name: x.name, value: x.code.value, description: x.code.description ?? '' },
			),
		...deletes.map((x) => ({ name: x.name, delete: true })),
	];
	if (edits.length) results.push(...(await client.setTokens(file, edits)));
	const failed = refusals(results);
	if (failed.length) throw new Error(`Paper refused some tokens:\n${failed.map((f) => `  ${f}`).join('\n')}`);
	const after = paperSide((await client.getTokens(file)).tokens);
	await keepLock(s, lockAfterPush(s.steps, s.code, after, new Map(Object.entries(s.lock.tokens))));
	const sent = toCreate.length + edits.length;
	return {
		ok: true,
		steps: s.steps,
		sent,
		text: sent ? `Sent ${sent} changes to Paper.` : 'Paper already matches the code.',
	};
}

const setPath = (doc: Record<string, unknown>, path: readonly string[]) => {
	let at = doc;
	for (const key of path) at = at[key] as Record<string, unknown>;
	return at;
};

export async function paperPull(
	config: ResolvedConfig,
	client: PaperClient,
): Promise<SyncReport & { pulled: string[]; deleted: string[] }> {
	const s = await open(config, client);
	const blocked = s.steps.filter(blocksPull);
	if (blocked.length)
		return {
			ok: false,
			steps: s.steps,
			pulled: [],
			deleted: [],
			text: `${describe(blocked)}\n\nThese changed on both sides. Decide which value wins, change it there, then pull again.`,
		};
	const src = dirname(config.resolver);
	const byCss = new Map<string, Entry>(s.entries.map((e) => [e.css, e]));
	const files = new Map<string, Record<string, unknown>>();
	const load = async (file: string) => {
		if (!files.has(file)) files.set(file, await readJson(resolve(src, file), {}));
		return files.get(file) as Record<string, unknown>;
	};
	const pulled: string[] = [];
	for (const step of s.steps) {
		if (step.kind === 'paper-changed') {
			const entry = byCss.get(step.name);
			if (!entry?.source) continue;
			const node = setPath(await load(entry.source.file), entry.source.path);
			node.$value = fromPaper(step.paper.type, step.paper.value, byCss).$value;
			if (step.paper.description !== undefined) node.$description = step.paper.description;
			pulled.push(step.name);
		}
		if (step.kind === 'paper-new') {
			const doc = await load(config.paper.inbox);
			const made = fromPaper(step.paper.type, step.paper.value, byCss);
			const key = step.name.replace(/^--/, '').replace(new RegExp(`^${config.prefix}`), '');
			doc[key] = {
				$type: made.$type,
				$value: made.$value,
				$description: step.paper.description ?? 'Made in Paper: say what it is for, then move it to the right file',
				$extensions: {
					[config.extension]: { paper: step.paper.type, ...(made.unit ? { unit: made.unit } : {}) },
				},
			};
			pulled.push(step.name);
		}
	}
	for (const [file, doc] of files) await writeJson(resolve(src, file), doc);
	if (files.has(config.paper.inbox)) {
		const resolver = await readJson<Resolver>(config.resolver, { sets: {} } as unknown as Resolver);
		const set = resolver.sets[config.paper.inboxSet];
		if (!set) throw new Error(`The resolver has no "${config.paper.inboxSet}" set to add ${config.paper.inbox} to`);
		if (!set.sources.some((x) => x.$ref === config.paper.inbox)) {
			set.sources.push({ $ref: config.paper.inbox });
			await writeJson(config.resolver, resolver);
		}
	}
	await build(config);
	await keepLock(s, lockAfterPull(s.steps, s.paper, new Map(Object.entries(s.lock.tokens)), pulled));
	const deleted = s.steps.filter((x) => x.kind === 'paper-deleted').map((x) => x.name);
	const lines = [
		pulled.length ? `Brought ${pulled.length} changes from Paper:\n  ${pulled.join('\n  ')}` : 'Nothing new in Paper.',
	];
	if (deleted.length) lines.push(`\nDeleted in Paper, still in code: ${deleted.join(', ')}`);
	return { ok: true, steps: s.steps, pulled, deleted, text: lines.join('\n') };
}
