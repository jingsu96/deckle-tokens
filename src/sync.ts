export interface Kept {
	readonly type: string;
	readonly value: string;
	readonly description?: string;
}
export type Side = ReadonlyMap<string, Kept>;

export type Step =
	| { readonly kind: 'same'; readonly name: string }
	| { readonly kind: 'rename'; readonly name: string; readonly from: string; readonly code: Kept }
	| { readonly kind: 'code-new'; readonly name: string; readonly code: Kept }
	| { readonly kind: 'code-changed'; readonly name: string; readonly code: Kept; readonly paper: Kept }
	| { readonly kind: 'code-deleted'; readonly name: string; readonly paper: Kept }
	| { readonly kind: 'paper-new'; readonly name: string; readonly paper: Kept }
	| { readonly kind: 'paper-changed'; readonly name: string; readonly code: Kept; readonly paper: Kept }
	| { readonly kind: 'paper-deleted'; readonly name: string; readonly code: Kept }
	| { readonly kind: 'never-synced'; readonly name: string; readonly code: Kept; readonly paper: Kept }
	| { readonly kind: 'conflict'; readonly name: string; readonly code: Kept; readonly paper: Kept; readonly was: Kept };

const GENERIC = new Set([
	'serif',
	'sans-serif',
	'monospace',
	'cursive',
	'fantasy',
	'system-ui',
	'ui-serif',
	'ui-sans-serif',
	'ui-monospace',
]);
const HEX = /^#[0-9a-f]{3,8}$/i;
export function norm(value: string | number): string {
	const s = String(value).trim().replace(/\s+/g, ' ');
	if (HEX.test(s)) {
		const h = s.slice(1).toUpperCase();
		const long = h.length <= 4 ? [...h].map((c) => c + c).join('') : h;
		return `#${long.endsWith('FF') && long.length === 8 ? long.slice(0, 6) : long}`;
	}
	if (/^-?\d+(\.\d+)?$/.test(s)) return String(Number(s));
	if (/^-?\d+(\.\d+)?%$/.test(s)) return String(Number(s.slice(0, -1)) / 100);
	if (s.includes(',') && !s.includes('('))
		return s
			.split(',')
			.map((f) => f.trim().replace(/^["']|["']$/g, ''))
			.map((f) => (GENERIC.has(f) ? f : `"${f}"`))
			.join(', ');
	return s;
}
const same = (a: Kept, b: Kept) =>
	norm(a.value) === norm(b.value) && (a.description ?? '') === (b.description ?? '') && a.type === b.type;

export function plan(code: Side, paper: Side, lock: Side, renamed: Readonly<Record<string, string>> = {}): Step[] {
	const steps: Step[] = [];
	const renamedFrom = new Map(
		Object.entries(renamed)
			.filter(([from, to]) => from !== to && paper.has(from) && !paper.has(to) && code.has(to))
			.map(([from, to]) => [to, from]),
	);
	const names = new Set([...code.keys(), ...paper.keys(), ...lock.keys()]);
	for (const from of renamedFrom.values()) names.delete(from);
	for (const name of [...names].sort()) {
		const c = code.get(name);
		const p = paper.get(name);
		const l = lock.get(name);
		const from = renamedFrom.get(name);
		if (from && c) {
			steps.push({ kind: 'rename', name, from, code: c });
			continue;
		}
		if (c && p) {
			if (same(c, p)) steps.push({ kind: 'same', name });
			else if (!l) steps.push({ kind: 'never-synced', name, code: c, paper: p });
			else if (same(p, l)) steps.push({ kind: 'code-changed', name, code: c, paper: p });
			else if (same(c, l)) steps.push({ kind: 'paper-changed', name, code: c, paper: p });
			else steps.push({ kind: 'conflict', name, code: c, paper: p, was: l });
		} else if (c) {
			if (l && same(c, l)) steps.push({ kind: 'paper-deleted', name, code: c });
			else if (l) steps.push({ kind: 'conflict', name, code: c, paper: { type: c.type, value: '(deleted)' }, was: l });
			else steps.push({ kind: 'code-new', name, code: c });
		} else if (p) {
			if (l && same(p, l)) steps.push({ kind: 'code-deleted', name, paper: p });
			else if (l) steps.push({ kind: 'conflict', name, code: { type: p.type, value: '(deleted)' }, paper: p, was: l });
			else steps.push({ kind: 'paper-new', name, paper: p });
		}
	}
	return steps;
}

export const blocksPush = (s: Step): boolean => s.kind === 'paper-changed' || s.kind === 'conflict';
export const blocksPull = (s: Step): boolean => s.kind === 'conflict';

export type StepKind = Step['kind'];

export function summarise(steps: readonly Step[]): Record<StepKind, number> {
	const counts = {
		same: 0,
		rename: 0,
		'code-new': 0,
		'code-changed': 0,
		'code-deleted': 0,
		'paper-new': 0,
		'paper-changed': 0,
		'paper-deleted': 0,
		'never-synced': 0,
		conflict: 0,
	} satisfies Record<StepKind, number>;
	for (const s of steps) counts[s.kind] += 1;
	return counts;
}
