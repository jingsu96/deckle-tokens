import { existsSync } from 'node:fs';
import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const STARTER = fileURLToPath(new URL('../starter', import.meta.url));

async function walk(dir: string): Promise<string[]> {
	const items = await readdir(dir, { withFileTypes: true });
	const nested = await Promise.all(
		items.map((i) => (i.isDirectory() ? walk(join(dir, i.name)) : Promise.resolve([join(dir, i.name)]))),
	);
	return nested.flat();
}

export async function init(target: string, options: { readonly force?: boolean } = {}): Promise<string[]> {
	const files = (await walk(STARTER)).map((f) => relative(STARTER, f)).sort();
	const clash = files.filter((f) => existsSync(join(target, f)));
	if (clash.length && !options.force)
		throw new Error(`These files already exist (use --force to replace them):\n  ${clash.join('\n  ')}`);
	for (const file of files) {
		await mkdir(dirname(join(target, file)), { recursive: true });
		await copyFile(join(STARTER, file), join(target, file));
	}
	return files;
}
