import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PaperClient, PaperToken, PaperTokenEdit } from '../src/index.ts';
import { type Config, loadConfig, type ResolvedConfig, resolveConfig } from '../src/index.ts';

export const STARTER = fileURLToPath(new URL('../starter', import.meta.url));
export const FIXTURES = fileURLToPath(new URL('./fixtures', import.meta.url));

export async function scratch(prefix = 'deckle-'): Promise<{ dir: string; done: () => Promise<void> }> {
	const dir = await mkdtemp(join(tmpdir(), prefix));
	return { dir, done: () => rm(dir, { recursive: true, force: true }) };
}

export async function starterCopy(): Promise<{ dir: string; config: ResolvedConfig; done: () => Promise<void> }> {
	const { dir, done } = await scratch('deckle-starter-');
	await cp(STARTER, dir, { recursive: true });
	const base = await loadConfig(join(STARTER, 'deckle.config.ts'));
	const config = { ...base, root: dir, resolver: join(dir, 'tokens/tokens.resolver.json'), outDir: join(dir, 'dist') };
	return {
		dir,
		config: {
			...config,
			paper: { ...config.paper, file: 'FILE', lock: join(dir, 'paper.lock.json') },
		},
		done,
	};
}

export const fixture = (name: string, config: Config = {}): ResolvedConfig =>
	resolveConfig({ resolver: `${name}/tokens.resolver.json`, ...config }, FIXTURES);

export class FakePaper implements PaperClient {
	tokens: PaperToken[] = [];
	calls: { tool: string; tokens: readonly unknown[] }[] = [];
	refuse = new Set<string>();

	async getTokens() {
		return { tokens: this.tokens.map((t) => ({ ...t })), hash: String(JSON.stringify(this.tokens).length) };
	}
	async createTokens(_file: string, tokens: readonly PaperToken[]) {
		this.calls.push({ tool: 'create_tokens', tokens });
		return tokens.map((t) => {
			if (this.refuse.has(t.name)) return { name: t.name, result: 'error', message: 'no' };
			this.tokens.push({ ...t });
			return { name: t.name, result: 'created' };
		});
	}
	async setTokens(_file: string, edits: readonly PaperTokenEdit[]) {
		this.calls.push({ tool: 'set_tokens', tokens: edits });
		return [
			{
				results: edits.map((e) => {
					const i = this.tokens.findIndex((t) => t.name === e.name);
					if (i < 0) return { name: e.name, result: 'error', message: 'not found' };
					const t = this.tokens[i] as PaperToken;
					if (e.delete) this.tokens.splice(i, 1);
					else
						this.tokens[i] = {
							...t,
							...(e.newName ? { name: e.newName } : {}),
							...(e.value !== undefined ? { value: e.value } : {}),
							...(e.description !== undefined ? { description: e.description } : {}),
						};
					return { name: e.name, result: 'updated' };
				}),
			},
		];
	}
	set(name: string, value: string | number, description?: string) {
		const t = this.tokens.find((x) => x.name === name);
		if (!t) throw new Error(`fake Paper has no ${name}`);
		Object.assign(t, { value }, description === undefined ? {} : { description });
	}
	async close() {}
}
