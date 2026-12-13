import { existsSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export type Tier = 'base' | 'semantic' | 'component' | 'derived';

export type PaperType =
	| 'color'
	| 'fontFamily'
	| 'fontSize'
	| 'fontWeight'
	| 'letterSpacing'
	| 'lineHeight'
	| 'opacity'
	| 'radius'
	| 'spacing'
	| 'breakpoint'
	| 'container';

export const PAPER_TYPES: readonly PaperType[] = [
	'color',
	'fontFamily',
	'fontSize',
	'fontWeight',
	'letterSpacing',
	'lineHeight',
	'opacity',
	'radius',
	'spacing',
	'breakpoint',
	'container',
];

export type Severity = 'error' | 'off';

export interface MediaContext {
	value(path: string): string;
	number(path: string): number;
}

export type MediaQuery = string | ((tokens: MediaContext) => string);

export interface ContrastPair {
	readonly fg: string;
	readonly bg: string | readonly string[];
	readonly min: number;
}

export interface PaperRule {
	readonly match: string;
	readonly type: PaperType | false;
}

export interface PaperConfig {
	readonly file?: string;
	readonly url?: string;
	readonly lock?: string;
	readonly inbox?: string;
	readonly inboxSet?: string;
	readonly renamed?: Readonly<Record<string, string>>;
	readonly types?: readonly PaperRule[];
}

export interface Config {
	readonly resolver?: string;
	readonly outDir?: string;
	readonly extension?: string;
	readonly prefix?: string;
	readonly tiers?: { readonly base?: string; readonly semantic?: string; readonly component?: string };
	readonly rules?: {
		readonly baseReferences?: Severity;
		readonly componentColors?: Severity;
		readonly descriptions?: Severity;
		readonly contrast?: Severity;
	};
	readonly themeable?: { readonly selector?: string } | false;
	readonly modifiers?: Readonly<Record<string, { readonly attribute?: string }>>;
	readonly typeRoles?: { readonly group?: string } | false;
	readonly media?: Readonly<Record<string, MediaQuery>>;
	readonly contrast?: readonly ContrastPair[];
	readonly paper?: PaperConfig;
}

export interface ResolvedConfig {
	readonly root: string;
	readonly resolver: string;
	readonly outDir: string;
	readonly extension: string;
	readonly prefix: string;
	readonly tiers: { readonly base: string; readonly semantic: string; readonly component: string };
	readonly rules: {
		readonly baseReferences: Severity;
		readonly componentColors: Severity;
		readonly descriptions: Severity;
		readonly contrast: Severity;
	};
	readonly themeable: { readonly selector: string } | false;
	readonly modifiers: Readonly<Record<string, { readonly attribute?: string }>>;
	readonly typeRoles: { readonly group: string } | false;
	readonly media: Readonly<Record<string, MediaQuery>>;
	readonly contrast: readonly ContrastPair[];
	readonly paper: {
		readonly file: string;
		readonly url: string;
		readonly lock: string;
		readonly inbox: string;
		readonly inboxSet: string;
		readonly renamed: Readonly<Record<string, string>>;
		readonly types: readonly PaperRule[];
	};
}

export const CONFIG_FILES = ['deckle.config.ts', 'deckle.config.mts', 'deckle.config.js', 'deckle.config.mjs'];
export const DEFAULT_PAPER_URL = 'http://127.0.0.1:29979/mcp';

export function defineConfig(config: Config): Config {
	return config;
}

const at = (root: string, path: string) => (isAbsolute(path) ? path : resolve(root, path));

export function resolveConfig(config: Config = {}, root = process.cwd()): ResolvedConfig {
	const tiers = { base: 'base', semantic: 'semantic', component: 'component', ...config.tiers };
	const paper = config.paper ?? {};
	return {
		root,
		resolver: at(root, config.resolver ?? 'tokens/tokens.resolver.json'),
		outDir: at(root, config.outDir ?? 'dist'),
		extension: config.extension ?? 'dev.deckle',
		prefix: config.prefix ?? '',
		tiers,
		rules: {
			baseReferences: 'error',
			componentColors: 'error',
			descriptions: 'error',
			contrast: 'error',
			...config.rules,
		},
		themeable: config.themeable === false ? false : { selector: config.themeable?.selector ?? '[data-theme]' },
		modifiers: config.modifiers ?? {},
		typeRoles: config.typeRoles ? { group: config.typeRoles.group ?? 'type' } : false,
		media: config.media ?? {},
		contrast: config.contrast ?? [],
		paper: {
			file: process.env.DECKLE_PAPER_FILE ?? paper.file ?? '',
			url: process.env.DECKLE_PAPER_URL ?? paper.url ?? DEFAULT_PAPER_URL,
			lock: at(root, paper.lock ?? 'paper.lock.json'),
			inbox: paper.inbox ?? 'from-paper.tokens.json',
			inboxSet: paper.inboxSet ?? tiers.semantic,
			renamed: paper.renamed ?? {},
			types: paper.types ?? [],
		},
	};
}

export function findConfig(cwd = process.cwd()): string | undefined {
	for (const name of CONFIG_FILES) {
		const path = resolve(cwd, name);
		if (existsSync(path)) return path;
	}
	return undefined;
}

export async function loadConfig(path?: string, cwd = process.cwd()): Promise<ResolvedConfig> {
	const file = path ? at(cwd, path) : findConfig(cwd);
	if (!file) return resolveConfig({}, cwd);
	if (!existsSync(file)) throw new Error(`No config at ${file}`);
	const mod = (await import(pathToFileURL(file).href)) as { default?: Config };
	return resolveConfig(mod.default ?? {}, dirname(file));
}
