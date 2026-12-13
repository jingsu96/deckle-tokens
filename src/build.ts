import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import StyleDictionary from 'style-dictionary';
import type { TransformedToken } from 'style-dictionary/types';
import type { Config, MediaContext, PaperType, ResolvedConfig, Tier } from './config.ts';
import { PAPER_TYPES, resolveConfig } from './config.ts';
import { checkContrast } from './contrast.ts';
import { colourCss, num, paperHex, plain, refOf, refsIn } from './values.ts';

type Ref = { readonly $ref: string };

export interface Resolver {
	readonly version: string;
	readonly name?: string;
	readonly description?: string;
	readonly sets: Record<string, { readonly description?: string; readonly sources: Ref[] }>;
	readonly modifiers?: Record<
		string,
		{ readonly contexts: Record<string, readonly Ref[]>; readonly default: string; readonly description?: string }
	>;
	readonly resolutionOrder: readonly Ref[];
}

export interface Entry {
	readonly path: string;
	readonly css: `--${string}`;
	readonly type: string;
	readonly tier: Tier;
	readonly value: string;
	readonly resolved: string;
	readonly description?: string;
	readonly themeable: boolean;
	readonly scoped?: string;
	readonly source?: { readonly file: string; readonly path: readonly string[] };
	readonly paper?: { readonly type: PaperType; readonly value: string | number };
}

export interface ModifierInfo {
	readonly attribute: string;
	readonly default: string;
	readonly contexts: readonly string[];
	readonly description?: string;
}

export interface Manifest {
	readonly version: string;
	readonly generator: string;
	readonly prefix: string;
	readonly themeable: string | null;
	readonly modifiers: Readonly<Record<string, ModifierInfo>>;
	readonly contextValues: Readonly<Record<string, Readonly<Record<string, string>>>>;
	readonly media: Readonly<Record<string, string>>;
	readonly tokens: readonly Entry[];
}

export interface BuildOptions {
	readonly outDir?: string;
	readonly write?: boolean;
}

export interface BuildResult {
	readonly entries: Entry[];
	readonly manifest: Manifest;
	readonly css: string;
	readonly files: readonly string[];
}

export class TokenError extends Error {
	readonly problems: readonly string[];
	constructor(problems: readonly string[]) {
		super(`Token problems:\n${problems.map((p) => `  ${p}`).join('\n')}`);
		this.name = 'TokenError';
		this.problems = problems;
	}
}

export const OUTPUT_FILES = ['tokens.css', 'media.css', 'tokens.js', 'tokens.d.ts', 'tokens.json'] as const;

const isResolved = (c: Config | ResolvedConfig): c is ResolvedConfig => typeof (c as ResolvedConfig).root === 'string';

export async function readResolver(path: string): Promise<Resolver> {
	let resolver: Resolver;
	try {
		resolver = JSON.parse(await readFile(path, 'utf8')) as Resolver;
	} catch (e) {
		throw new Error(`Couldn’t read the resolver at ${path}: ${(e as Error).message}`);
	}
	if (resolver.version !== '2025.10') throw new Error(`${path} must be a DTCG resolver with "version": "2025.10"`);
	return resolver;
}

async function dictionary(files: readonly string[]) {
	const sd = new StyleDictionary({
		source: [...files],
		usesDtcg: true,
		log: { verbosity: 'silent', warnings: 'disabled', errors: { brokenReferences: 'throw' } },
		platforms: { css: { transforms: [] } },
	});
	const { allTokens } = await sd.getPlatformTokens('css');
	return allTokens;
}

function closure(start: Iterable<string>, users: ReadonlyMap<string, ReadonlySet<string>>) {
	const out = new Set<string>();
	const queue = [...start];
	while (queue.length) {
		const at = queue.pop() as string;
		for (const user of users.get(at) ?? []) {
			if (out.has(user)) continue;
			out.add(user);
			queue.push(user);
		}
	}
	return out;
}

export function matchPath(pattern: string, path: readonly string[]): boolean {
	const parts = pattern.split('.');
	const go = (i: number, j: number): boolean => {
		if (i === parts.length) return j === path.length;
		const p = parts[i];
		if (p === '**') return go(i + 1, j) || (j < path.length && go(i, j + 1));
		if (j === path.length) return false;
		return (p === '*' || p === path[j]) && go(i + 1, j + 1);
	};
	return go(0, 0);
}

const block = (selector: string, lines: readonly string[]) =>
	`${selector} {\n${lines.map((l) => `\t${l}`).join('\n')}\n}\n`;

const union = (items: readonly string[]) => (items.length ? items.map((i) => JSON.stringify(i)).join(' | ') : 'never');

export async function build(input: Config | ResolvedConfig = {}, options: BuildOptions = {}): Promise<BuildResult> {
	const config = isResolved(input) ? input : resolveConfig(input);
	const ext = config.extension;
	const src = dirname(config.resolver);
	const resolver = await readResolver(config.resolver);
	const cssName = (path: readonly string[]) => `--${config.prefix}${path.join('-')}` as const;
	const extOf = (t: TransformedToken) => (t.$extensions?.[ext] ?? {}) as Record<string, unknown>;

	const setOfFile = new Map<string, string>();
	const setFiles: string[] = [];
	const modifiers: { name: string; spec: NonNullable<Resolver['modifiers']>[string] }[] = [];
	for (const step of resolver.resolutionOrder) {
		const [, kind, name] = step.$ref.split('/');
		if (kind === 'sets') {
			const set = resolver.sets[name as string];
			if (!set) throw new Error(`The resolver’s resolutionOrder names a set "${name}" that it doesn’t define`);
			for (const s of set.sources) {
				const file = resolve(src, s.$ref);
				setFiles.push(file);
				setOfFile.set(file, name as string);
			}
		} else if (kind === 'modifiers') {
			const spec = resolver.modifiers?.[name as string];
			if (!spec) throw new Error(`The resolver’s resolutionOrder names a modifier "${name}" that it doesn’t define`);
			if (!(spec.default in spec.contexts))
				throw new Error(`Modifier "${name}" has default "${spec.default}", which isn’t one of its contexts`);
			modifiers.push({ name: name as string, spec });
		} else throw new Error(`Can’t follow ${step.$ref} in resolutionOrder: use #/sets/<name> or #/modifiers/<name>`);
	}
	const tierOfSet: Record<string, Tier> = {
		[config.tiers.base]: 'base',
		[config.tiers.semantic]: 'semantic',
		[config.tiers.component]: 'component',
	};
	const tierOf = (file: string): Tier => tierOfSet[setOfFile.get(resolve(file)) ?? ''] ?? 'semantic';
	const attributeOf = (name: string) => config.modifiers[name]?.attribute ?? `data-${name}`;
	const contextFiles = (m: (typeof modifiers)[number], context: string) =>
		(m.spec.contexts[context] ?? []).map((s) => resolve(src, s.$ref));
	const defaults = modifiers.flatMap((m) => contextFiles(m, m.spec.default));
	const tokens = await dictionary([...setFiles, ...defaults]);
	const byPath = new Map(tokens.map((t) => [t.path.join('.'), t]));
	const byCssName = new Map(tokens.map((t) => [cssName(t.path), t]));

	const raw = new Map<string, unknown>();
	for (const file of new Set(tokens.map((t) => resolve(t.filePath))))
		raw.set(file, JSON.parse(await readFile(file, 'utf8')));
	const groupDescribed = (t: TransformedToken) => {
		let at = raw.get(resolve(t.filePath)) as Record<string, unknown> | undefined;
		for (const key of t.path.slice(0, -1)) at = at?.[key] as Record<string, unknown> | undefined;
		return typeof at?.$description === 'string' && at.$description.length > 0;
	};

	const scaleOf = (t: TransformedToken): TransformedToken | undefined => {
		const by = extOf(t).scaledBy;
		if (typeof by !== 'string') return undefined;
		return byPath.get(by) ?? byCssName.get(`--${config.prefix}${by}`) ?? byCssName.get(`--${by}`);
	};

	const cssValue = (
		token: TransformedToken,
		map: ReadonlyMap<string, TransformedToken>,
		resolveRefs: boolean,
	): string => {
		const type = token.$type ?? '';
		const tokenExt = extOf(token);
		const original = token.original.$value as unknown;
		const part = (value: unknown, as: string): string => {
			const ref = refOf(value);
			if (ref !== undefined) {
				const target = map.get(ref);
				if (!target) throw new Error(`${token.path.join('.')} points at {${ref}}, which doesn’t exist`);
				return resolveRefs ? cssValue(target, map, true) : `var(${cssName(target.path)})`;
			}
			if (as === 'color') return colourCss(value);
			if (as === type) {
				const scale = scaleOf(token);
				return plain(as, value, tokenExt, scale ? `${cssName(scale.path)}` : undefined);
			}
			return plain(as, value, {});
		};
		if (refOf(original) !== undefined) return part(original, type);
		if (type === 'shadow') {
			const list = Array.isArray(original) ? original : [original];
			return list
				.map((s: Record<string, unknown>) =>
					[
						s.inset ? 'inset' : '',
						part(s.offsetX, 'dimension'),
						part(s.offsetY, 'dimension'),
						part(s.blur, 'dimension'),
						part(s.spread, 'dimension'),
						part(s.color, 'color'),
					]
						.filter(Boolean)
						.join(' '),
				)
				.join(', ');
		}
		if (type === 'border' && original && typeof original === 'object' && !Array.isArray(original)) {
			const b = original as Record<string, unknown>;
			return [part(b.width, 'dimension'), part(b.style, 'strokeStyle'), part(b.color, 'color')].join(' ');
		}
		if (type === 'transition' && original && typeof original === 'object' && !Array.isArray(original)) {
			const t = original as Record<string, unknown>;
			return [part(t.duration, 'duration'), part(t.timingFunction, 'cubicBezier'), part(t.delay, 'duration')].join(' ');
		}
		return part(original, type);
	};

	const problems: string[] = [];
	const users = new Map<string, Set<string>>();
	const use = (from: string, user: string) => {
		if (!users.has(from)) users.set(from, new Set());
		users.get(from)?.add(user);
	};
	for (const t of tokens) {
		const key = t.path.join('.');
		const tier = tierOf(t.filePath);
		for (const ref of refsIn(t.original.$value)) {
			use(ref, key);
			const target = byPath.get(ref);
			if (!target) continue;
			const targetTier = tierOf(target.filePath);
			if (tier === 'base' && config.rules.baseReferences === 'error')
				problems.push(`${key} is a base token, so it can’t point at {${ref}}`);
			if (
				tier === 'component' &&
				t.$type === 'color' &&
				targetTier === 'base' &&
				config.rules.componentColors === 'error'
			)
				problems.push(`${key} is a component colour, so it must use a semantic colour, not {${ref}}`);
		}
		if (typeof extOf(t).scaledBy === 'string') {
			const by = scaleOf(t);
			if (!by) problems.push(`${key} is scaled by ${String(extOf(t).scaledBy)}, which isn’t a token`);
			else use(by.path.join('.'), key);
		}
		const inTypeRole = config.typeRoles && t.path[0] === config.typeRoles.group && t.path.length === 3;
		if (
			tier === 'semantic' &&
			config.rules.descriptions === 'error' &&
			!t.$description &&
			!groupDescribed(t) &&
			!inTypeRole
		)
			problems.push(`${key} needs a $description: say what it is for`);
	}

	const typeGroup = config.typeRoles ? config.typeRoles.group : null;
	const roles = typeGroup
		? [...new Set(tokens.filter((t) => t.path[0] === typeGroup && t.path.length === 3).map((t) => t.path[1] as string))]
		: [];
	const derived = roles.map((role) => {
		const p = (leaf: string) => `${typeGroup}.${role}.${leaf}`;
		const v = (leaf: string) => `var(${cssName([typeGroup as string, role, leaf])})`;
		for (const leaf of ['size', 'leading', 'weight', 'family'])
			if (!byPath.has(p(leaf))) problems.push(`${typeGroup}.${role} needs a ${leaf}`);
		for (const leaf of ['size', 'leading', 'weight', 'family']) use(p(leaf), `${typeGroup}.${role}`);
		return {
			key: `${typeGroup}.${role}`,
			css: cssName([typeGroup as string, role]),
			value: `${v('weight')} ${v('size')}/${v('leading')} ${v('family')}`,
		};
	});
	if (problems.length) throw new TokenError(problems);

	const themeSelector = config.themeable ? config.themeable.selector : null;
	const themeable = tokens.filter((t) => extOf(t).themeable === true);
	const themeScoped = themeSelector
		? closure(
				themeable.map((t) => t.path.join('.')),
				users,
			)
		: new Set<string>();

	const contexts: { selector: string; overrides: Map<string, string> }[] = [];
	const contextValues: Record<string, Record<string, string>> = {};
	for (const m of modifiers) {
		const attribute = attributeOf(m.name);
		const touched = new Map<string, { changed: Map<string, string>; map: Map<string, TransformedToken> }>();
		for (const context of Object.keys(m.spec.contexts)) {
			const files = contextFiles(m, context);
			const all = await dictionary([...setFiles, ...files]);
			const map = new Map(all.map((t) => [t.path.join('.'), t]));
			const changed = new Map<string, string>();
			for (const f of files)
				for (const t of all) if (resolve(t.filePath) === f) changed.set(t.path.join('.'), cssValue(t, map, false));
			for (const key of changed.keys())
				if (!byPath.has(key))
					throw new Error(`${m.name}=${context} sets ${key}, which isn’t a token outside the modifier`);
			touched.set(context, { changed, map });
		}
		const keys = new Set([...touched.values()].flatMap((c) => [...c.changed.keys()]));
		const dependents = closure(keys, users);
		for (const [context, { changed, map }] of touched) {
			const overrides = new Map<string, string>();
			for (const k of keys) {
				const t = byPath.get(k) as TransformedToken;
				overrides.set(cssName(t.path), changed.get(k) ?? cssValue(t, byPath, false));
			}
			contexts.push({ selector: `[${attribute}="${context}"]`, overrides });
			const values: Record<string, string> = {};
			for (const k of [...keys, ...dependents]) {
				const t = map.get(k);
				if (t) values[k] = cssValue(t, map, true);
			}
			if (context !== m.spec.default) contextValues[`${m.name}=${context}`] = values;
		}
		const any = { selector: `[${attribute}]`, overrides: new Map<string, string>() };
		for (const k of dependents) {
			const t = byPath.get(k);
			const d = derived.find((x) => x.key === k);
			if (t) any.overrides.set(cssName(t.path), cssValue(t, byPath, false));
			else if (d) any.overrides.set(d.css, d.value);
		}
		contexts.push(any);
	}

	const defaultRules = (): { match: string; type: PaperType; from: readonly string[] }[] => {
		const dim = ['dimension'];
		const both = ['dimension', 'number'];
		return [
			...(typeGroup
				? [
						{ match: `${typeGroup}.*.size`, type: 'fontSize' as const, from: dim },
						{ match: `${typeGroup}.*.leading`, type: 'lineHeight' as const, from: both },
						{ match: `${typeGroup}.*.tracking`, type: 'letterSpacing' as const, from: both },
					]
				: []),
			{ match: 'text.**', type: 'fontSize', from: dim },
			{ match: 'font-size.**', type: 'fontSize', from: dim },
			{ match: 'leading.**', type: 'lineHeight', from: both },
			{ match: 'line-height.**', type: 'lineHeight', from: both },
			{ match: 'tracking.**', type: 'letterSpacing', from: both },
			{ match: 'letter-spacing.**', type: 'letterSpacing', from: both },
			{ match: 'spacing.**', type: 'spacing', from: dim },
			{ match: 'radius.**', type: 'radius', from: dim },
			{ match: 'breakpoint.**', type: 'breakpoint', from: dim },
			{ match: 'container.**', type: 'container', from: dim },
			{ match: 'opacity.**', type: 'opacity', from: ['number'] },
		];
	};
	const rules = defaultRules();
	const paperTypeOf = (t: TransformedToken, tier: Tier): PaperType | null => {
		const forced = extOf(t).paper;
		if (tier === 'component' || forced === false) return null;
		if (typeof forced === 'string' && PAPER_TYPES.includes(forced as PaperType)) return forced as PaperType;
		for (const r of config.paper.types) if (matchPath(r.match, t.path)) return r.type || null;
		const type = t.$type ?? '';
		if (type === 'color' || type === 'fontFamily' || type === 'fontWeight') return type;
		for (const r of rules) if (r.from.includes(type) && matchPath(r.match, t.path)) return r.type;
		return null;
	};
	const leafOf = (t: TransformedToken): TransformedToken => {
		const ref = refOf(t.original.$value);
		const next = ref === undefined ? undefined : byPath.get(ref);
		return next ? leafOf(next) : t;
	};
	const paperLiteral = (type: PaperType, t: TransformedToken): string | number => {
		const leaf = leafOf(t);
		const value = leaf.original.$value as unknown;
		if (type === 'color') return paperHex(value);
		if (type === 'fontWeight' || type === 'opacity') return Number(value);
		if (typeof value === 'number' && type === 'letterSpacing') {
			const unit = extOf(leaf).unit;
			return `${num(value)}${typeof unit === 'string' ? unit : 'em'}`;
		}
		if (typeof value === 'number') return value;
		return plain(leaf.$type ?? '', value, {});
	};

	const entries: Entry[] = tokens.map((t) => {
		const tier = tierOf(t.filePath);
		const key = t.path.join('.');
		const type = paperTypeOf(t, tier);
		const ref = refOf(t.original.$value);
		const target = ref === undefined ? undefined : byPath.get(ref);
		const targetSynced = target ? paperTypeOf(target, tierOf(target.filePath)) !== null : false;
		const paper: Entry['paper'] = type
			? { type, value: target && targetSynced ? `var(${cssName(target.path)})` : paperLiteral(type, t) }
			: undefined;
		return {
			path: key,
			css: cssName(t.path),
			type: t.$type ?? '',
			tier,
			value: cssValue(t, byPath, false),
			resolved: cssValue(t, byPath, true),
			...(t.$description ? { description: t.$description } : {}),
			themeable: extOf(t).themeable === true,
			...(themeSelector && themeScoped.has(key) ? { scoped: themeSelector } : {}),
			source: { file: relative(src, t.filePath), path: t.path },
			...(paper ? { paper } : {}),
		};
	});
	const resolvedOf = (value: string) =>
		value.replace(/var\((--[a-zA-Z0-9_-]+)\)/g, (_, name: string) => {
			const e = entries.find((x) => x.css === name);
			return e?.resolved ?? name;
		});
	for (const d of derived)
		entries.push({
			path: d.key,
			css: d.css,
			type: 'typography',
			tier: 'derived',
			value: d.value,
			resolved: resolvedOf(d.value),
			description: `Shorthand for font: weight, size, line height and family of the ${d.key.split('.')[1]} role`,
			themeable: false,
			...(themeSelector && themeScoped.has(d.key) ? { scoped: themeSelector } : {}),
		});

	const byEntryPath = new Map(entries.map((e) => [e.path, e]));
	const mediaContext: MediaContext = {
		value(path) {
			const e = byEntryPath.get(path);
			if (!e) throw new Error(`A media query points at ${path}, which isn’t a token`);
			return e.resolved;
		},
		number(path) {
			return Number.parseFloat(this.value(path));
		},
	};
	const media: Record<string, string> = {};
	for (const [name, query] of Object.entries(config.media))
		media[name] =
			typeof query === 'function'
				? query(mediaContext)
				: query.replace(/\{([^{}]+)\}/g, (_, path: string) => mediaContext.value(path));

	const modifierInfo = Object.fromEntries(
		modifiers.map((m) => [
			m.name,
			{
				attribute: attributeOf(m.name),
				default: m.spec.default,
				contexts: Object.keys(m.spec.contexts),
				...(m.spec.description ? { description: m.spec.description } : {}),
			},
		]),
	);
	const manifest: Manifest = {
		version: resolver.version,
		generator: 'deckle-tokens',
		prefix: config.prefix,
		themeable: themeSelector,
		modifiers: modifierInfo,
		contextValues,
		media,
		tokens: entries,
	};

	if (config.contrast.length && config.rules.contrast === 'error') {
		const failed = checkContrast(manifest, config.contrast).filter((r) => !r.pass);
		if (failed.length) throw new TokenError(failed.map((r) => r.label));
	}

	const line = (e: { css: string; value: string }) => `${e.css}: ${e.value};`;
	const css = [
		block(':root', entries.map(line)),
		...(themeSelector
			? [block(themeSelector, entries.filter((e) => e.scoped === themeSelector && !e.themeable).map(line))]
			: []),
		...contexts
			.filter((c) => c.overrides.size)
			.map((c) =>
				block(
					c.selector,
					[...c.overrides].map(([k, v]) => `${k}: ${v};`),
				),
			),
	]
		.filter((b) => !b.endsWith('{\n\n}\n'))
		.join('\n');

	const mediaCss = Object.entries(media)
		.map(([name, query]) => `@custom-media --${name} ${query};`)
		.join('\n');
	const names = Object.fromEntries(entries.map((e) => [e.path, e.css]));
	const values = Object.fromEntries(entries.map((e) => [e.path, e.resolved]));
	const themeableNames = entries.filter((e) => e.themeable).map((e) => e.css);
	const contextNames = Object.fromEntries(modifiers.map((m) => [m.name, Object.keys(m.spec.contexts)]));
	const js = `export const names = ${JSON.stringify(names, null, '\t')};
export const values = ${JSON.stringify(values, null, '\t')};
export const themeable = ${JSON.stringify(themeableNames, null, '\t')};
export const contexts = ${JSON.stringify(contextNames, null, '\t')};
export const media = ${JSON.stringify(media, null, '\t')};
export const token = (path) => \`var(\${names[path]})\`;
`;
	const dts = `export type TokenPath = ${union(entries.map((e) => e.path))};
export type TokenVar = ${union(entries.map((e) => e.css))};
export type ThemeableVar = ${union(themeableNames)};
export type Modifier = ${union(modifiers.map((m) => m.name))};
export type MediaName = ${union(Object.keys(media).map((n) => `--${n}`))};
export declare const names: Readonly<Record<TokenPath, TokenVar>>;
export declare const values: Readonly<Record<TokenPath, string>>;
export declare const themeable: readonly ThemeableVar[];
export declare const contexts: Readonly<Record<Modifier, readonly string[]>>;
export declare const media: Readonly<Record<string, string>>;
export declare function token(path: TokenPath): \`var(\${TokenVar})\`;
`;
	const output: Record<(typeof OUTPUT_FILES)[number], string> = {
		'tokens.css': css,
		'media.css': mediaCss ? `${mediaCss}\n` : '',
		'tokens.js': js,
		'tokens.d.ts': dts,
		'tokens.json': `${JSON.stringify(manifest, null, '\t')}\n`,
	};
	const out = options.outDir ? resolve(config.root, options.outDir) : config.outDir;
	const files = OUTPUT_FILES.map((name) => join(out, name));
	if (options.write !== false) {
		await mkdir(out, { recursive: true });
		await Promise.all(
			Object.entries(output).map(async ([name, text]) => {
				const tmp = join(out, `.${name}.tmp`);
				await writeFile(tmp, text);
				await rename(tmp, join(out, name));
			}),
		);
	}
	return { entries, manifest, css, files };
}
