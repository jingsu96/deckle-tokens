export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const repo = 'https://github.com/jingsu96/deckle-tokens';
export const contentPath = 'docs/content/docs';
export const asset = (path: string) => `${basePath}${path}`;
