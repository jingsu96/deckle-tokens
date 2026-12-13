#!/usr/bin/env node
import { watch } from 'node:fs';
import { dirname, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { build, TokenError } from './build.ts';
import { loadConfig } from './config.ts';
import { init } from './init.ts';
import { connectPaper, paperPull, paperPush, paperStatus } from './paper/index.ts';
import { VERSION } from './version.ts';

const HELP = `deckle ${VERSION}: DTCG design tokens for CSS, kept in step with Paper

Usage
  deckle build [--watch] [--out <dir>]   Build tokens.css, media.css, tokens.js, tokens.d.ts and tokens.json
  deckle paper status                    Show what differs between the code, Paper and the last sync
  deckle paper push [--force]            Make Paper match the code
  deckle paper pull                      Write Paper’s changes into the token files
  deckle init [--force]                  Add a starter deckle.config.ts and token set here

Options
  -c, --config <path>   Config file (default: deckle.config.ts, .mts, .js or .mjs in this folder)
  -h, --help            Show this help
  -v, --version         Show the version

Docs: https://jingsu96.github.io/deckle-tokens/`;

const out = (text: string) => process.stdout.write(`${text}\n`);
const err = (text: string) => process.stderr.write(`${text}\n`);

async function main(argv: string[]): Promise<number> {
	const { values, positionals } = parseArgs({
		args: argv,
		allowPositionals: true,
		options: {
			config: { type: 'string', short: 'c' },
			out: { type: 'string' },
			watch: { type: 'boolean', short: 'w' },
			force: { type: 'boolean', short: 'f' },
			help: { type: 'boolean', short: 'h' },
			version: { type: 'boolean', short: 'v' },
		},
	});
	const [command, sub] = positionals;
	if (values.version) {
		out(VERSION);
		return 0;
	}
	if (values.help || !command) {
		out(HELP);
		return values.help ? 0 : 1;
	}

	if (command === 'init') {
		const made = await init(process.cwd(), { force: values.force === true });
		out(`Made ${made.length} files:\n  ${made.join('\n  ')}\n\nNext: npx deckle build`);
		return 0;
	}

	const config = await loadConfig(values.config);

	if (command === 'build') {
		const once = async () => {
			const started = performance.now();
			try {
				const { entries } = await build(config, values.out ? { outDir: values.out } : {});
				out(`Built ${entries.length} tokens in ${Math.round(performance.now() - started)}ms`);
				return true;
			} catch (e) {
				err(e instanceof TokenError ? e.message : `Build failed: ${(e as Error).message}`);
				return false;
			}
		};
		const ok = await once();
		if (!values.watch) return ok ? 0 : 1;
		const folder = dirname(config.resolver);
		let timer: NodeJS.Timeout | undefined;
		watch(folder, { recursive: true }, () => {
			clearTimeout(timer);
			timer = setTimeout(() => void once(), 80);
		});
		out(`Watching ${relative(process.cwd(), folder) || '.'}`);
		return new Promise<number>(() => {});
	}

	if (command === 'paper') {
		if (!sub || !['status', 'push', 'pull'].includes(sub)) {
			err('Use: deckle paper status | push [--force] | pull');
			return 1;
		}
		const client = await connectPaper(config.paper.url);
		try {
			const report =
				sub === 'status'
					? await paperStatus(config, client)
					: sub === 'push'
						? await paperPush(config, client, { force: values.force === true })
						: await paperPull(config, client);
			out(report.text);
			return report.ok ? 0 : 1;
		} finally {
			await client.close();
		}
	}

	err(`Unknown command: ${command}\n\n${HELP}`);
	return 1;
}

main(process.argv.slice(2)).then(
	(code) => {
		process.exitCode = code;
	},
	(e: unknown) => {
		err(e instanceof Error ? e.message : String(e));
		process.exitCode = 1;
	},
);
