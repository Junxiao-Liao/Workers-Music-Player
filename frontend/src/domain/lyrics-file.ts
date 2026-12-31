const encodingOf = (bytes: Uint8Array): string => {
	if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
	if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
	try {
		new TextDecoder('utf-8', { fatal: true }).decode(bytes);
		return 'utf-8';
	} catch {
		return 'gb18030';
	}
};

export const readLyricsFile = async (file: File): Promise<string> => {
	const bytes = new Uint8Array(await file.arrayBuffer());
	return new TextDecoder(encodingOf(bytes)).decode(bytes);
};
