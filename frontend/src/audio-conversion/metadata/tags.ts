import { parseBlob, selectCover, type IAudioMetadata, type ILyricsTag, type IPicture } from 'music-metadata';
import type { SongTags } from '../domain';

export type EmbeddedMetadata = {
	tags: SongTags;
	picture: IPicture | null;
};

export const pictureBlob = ({ data, format }: IPicture): Blob => new Blob([new Uint8Array(data)], { type: format });

const noMetadata: EmbeddedMetadata = {
	tags: { title: null, artists: [], album: null, trackNumber: null, year: null, genre: null, lyrics: null },
	picture: null
};

const customLyricsTag = /^TXXX:(uslt|sylt|(un)?(synced)?lyrics)$/i;

const textOrNull = (value: string | undefined): string | null => value?.trim() || null;

const lrcTimestamp = (milliseconds: number): string => {
	const centiseconds = Math.round(milliseconds / 10);
	const pad = (value: number): string => String(value).padStart(2, '0');
	return `[${pad(Math.floor(centiseconds / 6000))}:${pad(Math.floor(centiseconds / 100) % 60)}.${pad(centiseconds % 100)}]`;
};

const syncedLyrics = ({ syncText }: ILyricsTag): string | null =>
	syncText.length > 0 && syncText.every(({ timestamp }) => timestamp !== undefined)
		? syncText.map(({ text, timestamp = 0 }) => `${lrcTimestamp(timestamp)}${text.trim()}`).join('\n')
		: null;

const customLyrics = ({ native }: IAudioMetadata): string | null =>
	Object.values(native)
		.flatMap((tags) => tags ?? [])
		.filter(({ id }) => customLyricsTag.test(id))
		.map(({ value }) => (typeof value === 'string' ? textOrNull(value) : null))
		.find((text) => text !== null) ?? null;

const lyricsText = (metadata: IAudioMetadata): string | null => {
	const lyrics = metadata.common.lyrics ?? [];
	return (
		lyrics.map(syncedLyrics).find((text) => text !== null) ??
		lyrics.map(({ text }) => textOrNull(text)).find((text) => text !== null) ??
		customLyrics(metadata)
	);
};

export const readEmbeddedMetadata = async (file: Blob): Promise<EmbeddedMetadata> => {
	try {
		const metadata = await parseBlob(file);
		const { common } = metadata;
		const artists = common.artists ?? (common.artist ? [common.artist] : []);
		return {
			tags: {
				title: textOrNull(common.title),
				artists: [...new Set(artists.map((artist) => artist.trim()).filter(Boolean))],
				album: textOrNull(common.album),
				trackNumber: common.track.no,
				year: common.year ?? null,
				genre: textOrNull(common.genre?.join(', ')),
				lyrics: lyricsText(metadata)
			},
			picture: selectCover(common.picture)
		};
	} catch {
		return noMetadata;
	}
};
