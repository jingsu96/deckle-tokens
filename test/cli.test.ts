import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { scratch } from './helpers.ts';

const run = promisify(execFile);
const CLI = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const INDEX = fileURLToPath(new URL('../src/index.ts', import.meta.url));
const deckle = (args: string[], cwd: string) =>
	run(process.execPath, [CLI, ...args], { cwd }).then(
		(r) => ({ code: 0, ...r }),
		(e: { code: number; stdout: string; stderr: string }) => e,
	);

describe('the deckle command', () => {
	it('prints its version and help', async () => {
		const { dir, done } = await scratch();
		const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
		expect((await deckle(['--version'], dir)).stdout.trim()).toBe(pkg.version);
		expect((await deckle(['--help'], dir)).stdout).toContain('deckle paper push [--force]');
		expect((await deckle([], dir)).code).toBe(1);
		await done();
	});

	it('makes a starter that builds', async () => {
		const { dir, done } = await scratch();
		const made = await deckle(['init'], dir);
		expect(made.stdout).toContain('deckle.config.ts');
		const configPath = join(dir, 'deckle.config.ts');
		const config = await readFile(configPath, 'utf8');
		await writeFile(configPath, config.replace("from 'deckle-tokens'", `from '${INDEX}'`));
		const built = await deckle(['build'], dir);
		expect(built.stdout).toMatch(/^Built \d+ tokens in \d+ms/);
		await expect(readFile(join(dir, 'dist/tokens.css'), 'utf8')).resolves.toContain(':root {');
		const again = await deckle(['init'], dir);
		expect(again.code).toBe(1);
		expect(again.stderr).toContain('already exist');
		await done();
	});

	it('explains a broken token set and exits with 1', async () => {
		const { dir, done } = await scratch();
		const fixtures = fileURLToPath(new URL('./fixtures/invalid', import.meta.url));
		await writeFile(join(dir, 'deckle.config.mjs'), `export default { resolver: '${fixtures}/tokens.resolver.json' };`);
		const r = await deckle(['build'], dir);
		expect(r.code).toBe(1);
		expect(r.stderr).toContain('color.also-ink is a base token');
		await done();
	});

	it('asks for a paper subcommand', async () => {
		const { dir, done } = await scratch();
		const r = await deckle(['paper', 'sideways'], dir);
		expect(r.code).toBe(1);
		expect(r.stderr).toContain('deckle paper status | push [--force] | pull');
		await done();
	});
});
