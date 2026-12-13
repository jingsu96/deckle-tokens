export const REF = /^\{([^{}]+)\}$/;

export const num = (n: number) => String(Number(n.toFixed(4)));

export function refsIn(value: unknown): string[] {
	if (typeof value === 'string') return [...value.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1] as string);
	if (Array.isArray(value)) return value.flatMap(refsIn);
	if (value && typeof value === 'object') return Object.values(value).flatMap(refsIn);
	return [];
}

export const refOf = (value: unknown): string | undefined =>
	typeof value === 'string' ? (REF.exec(value)?.[1] ?? undefined) : undefined;

interface DtcgColour {
	readonly colorSpace?: string;
	readonly components: readonly number[];
	readonly alpha?: number;
	readonly hex?: string;
}

const isColour = (value: unknown): value is DtcgColour =>
	!!value && typeof value === 'object' && Array.isArray((value as DtcgColour).components);

function channels(value: unknown): [number, number, number, number] {
	if (typeof value === 'string') {
		const hex = /^#([0-9a-f]{3,8})$/i.exec(value.trim())?.[1];
		if (!hex) throw new Error(`Can’t read colour ${value}: use a DTCG colour object or a hex string`);
		const long = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex;
		const [r, g, b, a] = [0, 2, 4, 6].map((i) => Number.parseInt(long.slice(i, i + 2) || 'ff', 16));
		return [r ?? 0, g ?? 0, b ?? 0, (a ?? 255) / 255];
	}
	if (!isColour(value)) throw new Error(`Can’t read colour ${JSON.stringify(value)}`);
	if (value.colorSpace && value.colorSpace !== 'srgb') {
		if (!value.hex) throw new Error(`Colours in ${value.colorSpace} need a hex fallback`);
		const [r, g, b] = channels(value.hex);
		return [r, g, b, value.alpha ?? 1];
	}
	const [r, g, b] = value.components.map((v) => Math.round(v * 255)) as [number, number, number];
	return [r, g, b, value.alpha ?? 1];
}

export function colourCss(value: unknown): string {
	const [r, g, b, a] = channels(value);
	const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
	if (a === 1) return hex;
	if (a === 0) return 'transparent';
	return `rgb(${r} ${g} ${b} / ${num(a * 100)}%)`;
}

export function paperHex(value: unknown): string {
	const [r, g, b, a] = channels(value);
	const parts = [r, g, b];
	if (a < 1) parts.push(Math.round(a * 255));
	return `#${parts.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export function plain(type: string, value: unknown, ext: Record<string, unknown>, scale?: string): string {
	if (value && typeof value === 'object' && 'unit' in value && 'value' in value) {
		const v = value as { value: number; unit: string };
		return v.value === 0 ? '0' : `${num(v.value)}${v.unit}`;
	}
	if (type === 'number' && typeof value === 'number' && typeof ext.unit === 'string') {
		if (value === 0) return '0';
		const withUnit = `${num(value)}${ext.unit}`;
		return scale ? `calc(${withUnit} * var(${scale}))` : withUnit;
	}
	if (type === 'fontFamily')
		return (Array.isArray(value) ? value : [value])
			.map((f) => (/\s/.test(String(f)) ? `"${f}"` : String(f)))
			.join(', ');
	if (type === 'cubicBezier' && Array.isArray(value)) return `cubic-bezier(${value.join(', ')})`;
	if (type === 'strokeStyle' && typeof value === 'string') return value;
	if (type === 'color') return colourCss(value);
	if (value && typeof value === 'object')
		throw new Error(`Can’t write a ${type || 'token'} like ${JSON.stringify(value)}`);
	return String(value);
}
