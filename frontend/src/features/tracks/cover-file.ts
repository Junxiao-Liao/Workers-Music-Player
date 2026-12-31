export async function prepareCoverFile(file: File): Promise<Blob | null> {
	try {
		const { prepareCover } = await import('../../audio-conversion/metadata/cover');
		return (await prepareCover(file))?.blob ?? null;
	} catch {
		return null;
	}
}
