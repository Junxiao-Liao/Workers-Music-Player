export function encodeBase64Cursor(data: unknown): string {
	return btoa(encodeURIComponent(JSON.stringify(data)));
}

export function decodeBase64Cursor<T = unknown>(cursor: string): T {
	return JSON.parse(decodeURIComponent(atob(cursor)));
}

export function encodeOffsetCursor(offset: number): string {
	return encodeBase64Cursor({ offset });
}

export function decodeOffsetCursor(cursor: string | undefined): number {
	if (!cursor) return 0;
	try {
		const { offset } = decodeBase64Cursor<{ offset?: unknown }>(cursor);
		return typeof offset === 'number' && offset >= 0 ? offset : 0;
	} catch {
		return 0;
	}
}
