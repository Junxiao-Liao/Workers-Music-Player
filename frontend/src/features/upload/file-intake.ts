import { readLyricsFile } from '../../domain/lyrics-file';
import type { Upload } from './upload.type';

export type IntakeSong = { file: File; lyrics: string | null };

type Intake = {
	songs: readonly IntakeSong[];
	lyricsForExisting: readonly { id: string; lyrics: string }[];
	unmatchedLyrics: readonly string[];
	unsupported: number;
};

const audioName = /\.(mp3|m4a|m4b|mp4|aac|flac|wav|ogg|oga|opus|webm|mka|aif|aiff|wma|ape)$/i;
const lyricsName = /\.lrc$/i;

export const acceptedFiles = 'audio/*,.mp3,.m4a,.aac,.flac,.wav,.ogg,.opus,.webm,.mka,.lrc';

const isAudio = (file: File) => file.type.startsWith('audio/') || audioName.test(file.name);
const isLyrics = (file: File) => lyricsName.test(file.name);
const isHidden = (file: File) => file.name.startsWith('.');

const stemOf = ({ name }: File) => name.replace(/\.[^.]+$/, '').normalize('NFC').trim().toLocaleLowerCase();

export async function sortFiles(files: readonly File[], existing: readonly Upload[]): Promise<Intake> {
	const visible = files.filter((file) => !isHidden(file));
	const audio = visible.filter((file) => isAudio(file) && !isLyrics(file));
	const lyricsFiles = visible.filter(isLyrics);
	const texts = new Map(await Promise.all(lyricsFiles.map(async (file) => [stemOf(file), await readLyricsFile(file)] as const)));
	const audioStems = new Set(audio.map(stemOf));
	const open = existing.filter(({ stage }) => stage.kind !== 'landed' && stage.kind !== 'sending');
	const lyricsForExisting = open.flatMap(({ id, file }) => {
		const lyrics = audioStems.has(stemOf(file)) ? undefined : texts.get(stemOf(file));
		return lyrics === undefined ? [] : [{ id, lyrics }];
	});
	const matched = new Set([...audioStems, ...open.map(({ file }) => stemOf(file))]);
	return {
		songs: audio.map((file) => ({ file, lyrics: texts.get(stemOf(file)) ?? null })),
		lyricsForExisting,
		unmatchedLyrics: lyricsFiles.filter((file) => !matched.has(stemOf(file))).map(({ name }) => name),
		unsupported: visible.length - audio.length - lyricsFiles.length
	};
}
