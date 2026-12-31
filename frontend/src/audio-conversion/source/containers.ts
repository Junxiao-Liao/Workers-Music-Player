import { ADTS, FLAC, MATROSKA, MP3, MP4, OGG, QTFF, WAVE, WEBM, type InputFormat } from 'mediabunny';
import type { SourceContainer } from './domain';

const containers = new Map<InputFormat, SourceContainer>([
	[MP3, 'mp3'],
	[ADTS, 'adts'],
	[FLAC, 'flac'],
	[MP4, 'mp4'],
	[QTFF, 'mp4'],
	[WAVE, 'wav'],
	[OGG, 'ogg'],
	[WEBM, 'webm'],
	[MATROSKA, 'matroska']
]);

export const readableFormats = [...containers.keys()];

export const containerOf = (format: InputFormat): SourceContainer => containers.get(format) ?? 'other';

const fileTypes: Record<SourceContainer, { contentType: string; extension: string }> = {
	mp3: { contentType: 'audio/mpeg', extension: 'mp3' },
	adts: { contentType: 'audio/aac', extension: 'aac' },
	flac: { contentType: 'audio/flac', extension: 'flac' },
	mp4: { contentType: 'audio/mp4', extension: 'm4a' },
	wav: { contentType: 'audio/wav', extension: 'wav' },
	ogg: { contentType: 'audio/ogg', extension: 'ogg' },
	webm: { contentType: 'audio/webm', extension: 'webm' },
	matroska: { contentType: 'audio/x-matroska', extension: 'mka' },
	other: { contentType: 'application/octet-stream', extension: 'bin' }
};

export const uploadFile = (source: File, content: Blob, container: SourceContainer): File => {
	const { contentType, extension } = fileTypes[container];
	const stem = source.name.replace(/\.[^.]*$/, '') || 'song';
	return new File([content], `${stem}.${extension}`, { type: contentType });
};
