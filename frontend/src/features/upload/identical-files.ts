import type { Stage, Upload } from './upload.type';

const headway: Partial<Record<Stage['kind'], number>> = { identified: 1, converting: 2, ready: 3, sending: 4 };

const headwayOf = ({ stage }: Upload): number => headway[stage.kind] ?? 0;

const isIdentical = (upload: Upload, other: Upload): boolean =>
	other.id !== upload.id && upload.originalSha256 !== null && other.originalSha256 === upload.originalSha256 && other.libraryId === upload.libraryId;

export const identicalFiles = (upload: Upload, uploads: readonly Upload[]): readonly Upload[] => uploads.filter((other) => isIdentical(upload, other));

export function waitsForIdentical(upload: Upload, uploads: readonly Upload[]): boolean {
	const own = headwayOf(upload);
	const place = uploads.indexOf(upload);
	return uploads.some((other, index) => isIdentical(upload, other) && (headwayOf(other) > own || (headwayOf(other) === own && index < place)));
}
