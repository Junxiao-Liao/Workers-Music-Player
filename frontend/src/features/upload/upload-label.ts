import { isUnusable, type Upload } from './upload.type';

export type UploadLabel = { title: string; artistNames: readonly string[]; album: string | null };

export function labelOf(upload: Upload): UploadLabel {
	const { stage, details, file } = upload;
	if (stage.kind === 'landed') return { title: stage.song.title, artistNames: stage.song.artists.map(({ name }) => name), album: stage.song.album };
	return (isUnusable(upload) ? null : details) ?? { title: file.name, artistNames: [], album: null };
}
