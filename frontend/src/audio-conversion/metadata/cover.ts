import type { IPicture } from 'music-metadata';
import type { CoverImage } from '../domain';

const maximumEdge = 640;
const outputType = 'image/jpeg';
const outputQuality = 0.85;
const passthroughTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const render = async (bitmap: ImageBitmap): Promise<CoverImage | null> => {
	const scale = Math.min(1, maximumEdge / Math.max(bitmap.width, bitmap.height));
	const width = Math.max(1, Math.round(bitmap.width * scale));
	const height = Math.max(1, Math.round(bitmap.height * scale));
	const canvas = new OffscreenCanvas(width, height);
	const context = canvas.getContext('2d');
	if (!context) return null;
	context.fillStyle = '#ffffff';
	context.fillRect(0, 0, width, height);
	context.imageSmoothingQuality = 'high';
	context.drawImage(bitmap, 0, 0, width, height);
	const blob = await canvas.convertToBlob({ type: outputType, quality: outputQuality });
	return { blob, contentType: blob.type, width, height };
};

export const prepareCover = async (picture: IPicture | null): Promise<CoverImage | null> => {
	if (!picture) return null;
	try {
		const original = new Blob([new Uint8Array(picture.data)], { type: picture.format });
		const bitmap = await createImageBitmap(original);
		const rendered = await render(bitmap);
		const { width, height } = bitmap;
		bitmap.close();
		const originalFits = Math.max(width, height) <= maximumEdge && passthroughTypes.has(original.type);
		return originalFits && (!rendered || original.size <= rendered.blob.size)
			? { blob: original, contentType: original.type, width, height }
			: rendered;
	} catch {
		return null;
	}
};
