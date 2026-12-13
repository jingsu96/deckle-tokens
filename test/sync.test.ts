import { describe, expect, it } from 'vitest';
import { blocksPull, blocksPush, type Kept, norm, plan, summarise } from '../src/sync.ts';

const k = (value: string, description?: string): Kept => ({
	type: 'color',
	value,
	...(description ? { description } : {}),
});
const side = (o: Record<string, Kept>) => new Map(Object.entries(o));

describe('reading values the same way on both sides', () => {
	it('normalises colours, numbers, percentages and font lists', () => {
		expect(norm('#fff')).toBe('#FFFFFF');
		expect(norm('#16181dff')).toBe('#16181D');
		expect(norm('#16181d80')).toBe('#16181D80');
		expect(norm('400')).toBe('400');
		expect(norm(0.5)).toBe('0.5');
		expect(norm('45%')).toBe('0.45');
		expect(norm("Inter, 'Helvetica Neue', sans-serif")).toBe('"Inter", "Helvetica Neue", sans-serif');
		expect(norm('  var(--x)  ')).toBe('var(--x)');
	});
});

describe('the three-way plan', () => {
	it('tells who changed what since the last sync', () => {
		const lock = side({ a: k('#111111'), b: k('#222222'), c: k('#333333'), d: k('#444444'), e: k('#555555') });
		const code = side({ a: k('#111111'), b: k('#BBBBBB'), c: k('#333333'), d: k('#DDDDDD'), f: k('#666666') });
		const paper = side({
			a: k('#111111'),
			b: k('#222222'),
			c: k('#CCCCCC'),
			d: k('#EEEEEE'),
			e: k('#555555'),
			g: k('#777777'),
		});
		const kinds = Object.fromEntries(plan(code, paper, lock).map((s) => [s.name, s.kind]));
		expect(kinds).toEqual({
			a: 'same',
			b: 'code-changed',
			c: 'paper-changed',
			d: 'conflict',
			e: 'code-deleted',
			f: 'code-new',
			g: 'paper-new',
		});
	});

	it('spots deletions on each side, and deletions that clash with edits', () => {
		const lock = side({ gone: k('#111111'), edited: k('#222222'), lost: k('#333333') });
		const code = side({ gone: k('#111111'), edited: k('#999999') });
		const paper = side({ lost: k('#444444') });
		const kinds = Object.fromEntries(plan(code, paper, lock).map((s) => [s.name, s.kind]));
		expect(kinds).toEqual({ gone: 'paper-deleted', edited: 'conflict', lost: 'conflict' });
	});

	it('flags values that differ but were never synced', () => {
		const [step] = plan(side({ a: k('#111111') }), side({ a: k('#222222') }), side({}));
		expect(step?.kind).toBe('never-synced');
		expect(step && blocksPush(step)).toBe(false);
	});

	it('renames old Paper tokens instead of making new ones', () => {
		const steps = plan(
			side({ '--color-text-default': k('#16181D') }),
			side({ '--color-ink': k('#16181D') }),
			side({}),
			{
				'--color-ink': '--color-text-default',
			},
		);
		expect(steps).toEqual([{ kind: 'rename', name: '--color-text-default', from: '--color-ink', code: k('#16181D') }]);
	});

	it('ignores a rename once it has happened', () => {
		const steps = plan(side({ '--new': k('#111111') }), side({ '--new': k('#111111') }), side({}), {
			'--old': '--new',
		});
		expect(steps.map((s) => s.kind)).toEqual(['same']);
	});

	it('won’t push over changes made in Paper, or pull over a conflict', () => {
		const lock = side({ a: k('#111111') });
		const [changed] = plan(side({ a: k('#111111') }), side({ a: k('#999999') }), lock);
		const [conflict] = plan(side({ a: k('#888888') }), side({ a: k('#999999') }), lock);
		expect(changed && blocksPush(changed)).toBe(true);
		expect(changed && blocksPull(changed)).toBe(false);
		expect(conflict && blocksPull(conflict)).toBe(true);
	});

	it('notices a changed description too', () => {
		const lock = side({ a: k('#111111', 'Old') });
		const [step] = plan(side({ a: k('#111111', 'Old') }), side({ a: k('#111111', 'New words') }), lock);
		expect(step?.kind).toBe('paper-changed');
	});

	it('counts steps by kind', () => {
		const steps = plan(side({ a: k('#111111'), b: k('#222222') }), side({ a: k('#111111') }), side({}));
		expect(summarise(steps)).toMatchObject({ same: 1, 'code-new': 1, conflict: 0 });
	});
});
