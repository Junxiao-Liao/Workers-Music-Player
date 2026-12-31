import type { SourceContainer } from '../source/domain';
import { unsafeToStrip, type StrippedFile } from './domain';
import { stripFlac } from './flac';
import { stripFramedStream } from './framed-stream';
import { stripMp4 } from './mp4';

const strategies: Partial<Record<SourceContainer, (file: Blob) => Promise<StrippedFile>>> = {
	mp3: stripFramedStream,
	adts: stripFramedStream,
	flac: stripFlac,
	mp4: stripMp4
};

export const stripTags = async (file: Blob, container: SourceContainer): Promise<StrippedFile> =>
	strategies[container]?.(file) ?? unsafeToStrip(file);

export type { StrippedFile } from './domain';
