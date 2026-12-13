import { Client } from '@modelcontextprotocol/sdk/client';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { PaperType } from '../config.ts';
import { VERSION } from '../version.ts';

export interface PaperToken {
	readonly name: string;
	readonly type: PaperType | string;
	readonly value: string | number;
	readonly description?: string;
}

export interface PaperTokenEdit {
	readonly name: string;
	readonly newName?: string;
	readonly value?: string | number;
	readonly description?: string;
	readonly delete?: boolean;
}

export interface PaperClient {
	getTokens(file: string): Promise<{ tokens: PaperToken[]; hash: string }>;
	createTokens(file: string, tokens: readonly PaperToken[]): Promise<unknown[]>;
	setTokens(file: string, tokens: readonly PaperTokenEdit[]): Promise<unknown[]>;
	close(): Promise<void>;
}

type CallResult = { content: { type: string; text?: string }[]; isError?: boolean };

export async function connectPaper(url: string): Promise<PaperClient> {
	const client = new Client({ name: 'deckle-tokens', version: VERSION });
	try {
		await client.connect(new StreamableHTTPClientTransport(new URL(url)));
	} catch {
		throw new Error(`Couldn’t reach Paper at ${url}. Open the Paper desktop app and try again.`);
	}
	const call = async (name: string, args: Record<string, unknown>) => {
		const result = (await client.callTool({ name, arguments: args })) as CallResult;
		const texts = result.content.filter((c) => c.type === 'text').map((c) => c.text ?? '');
		if (result.isError) throw new Error(`Paper refused ${name}: ${texts.join(' ')}`);
		return texts.map((t) => {
			try {
				return JSON.parse(t) as Record<string, unknown>;
			} catch {
				return { text: t };
			}
		});
	};
	return {
		async getTokens(file) {
			const parts = await call('get_tokens', { fileId: file, format: 'json' });
			const tokens = (parts.find((p) => Array.isArray(p.tokens))?.tokens ?? []) as PaperToken[];
			const hash = (parts.find((p) => p.contentHash)?.contentHash as { tokens?: string } | undefined)?.tokens;
			return { tokens, hash: String(hash ?? '') };
		},
		createTokens: (file, tokens) => call('create_tokens', { fileId: file, tokens }),
		setTokens: (file, tokens) => call('set_tokens', { fileId: file, tokens }),
		close: () => client.close(),
	};
}

export function refusals(results: readonly unknown[]): string[] {
	const out: string[] = [];
	const walk = (v: unknown) => {
		if (Array.isArray(v)) v.forEach(walk);
		else if (v && typeof v === 'object') {
			const o = v as Record<string, unknown>;
			if (o.result === 'error') out.push(`${String(o.name ?? '?')}: ${String(o.message ?? 'refused')}`);
			else Object.values(o).forEach(walk);
		}
	};
	walk(results);
	return out;
}
