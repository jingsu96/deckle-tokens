import { resolve } from 'node:path';
import globalData from '@csstools/postcss-global-data';
import type { AcceptedPlugin } from 'postcss';
import customMedia from 'postcss-custom-media';

export interface PostcssOptions {
	readonly media?: string;
	readonly root?: string;
	readonly plugins?: readonly AcceptedPlugin[];
}

export function postcssPreset(options: PostcssOptions = {}): { plugins: AcceptedPlugin[] } {
	const media = resolve(options.root ?? process.cwd(), options.media ?? 'dist/media.css');
	return { plugins: [globalData({ files: [media] }), customMedia(), ...(options.plugins ?? [])] };
}

export default postcssPreset;
