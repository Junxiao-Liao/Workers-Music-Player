import { readLyricsFile } from '../../domain/lyrics-file';

export type IntakeSong = { file: File; lyrics: string | null };

export type LooseLyrics = { fileName: string; stem: string; lyrics: string };

type Intake = {
	songs: readonly IntakeSong[];
	looseLyrics: readonly LooseLyrics[];
	unsupported: number;
};

const audioName = /\.(mp3|m4a|m4b|mp4|aac|flac|wav|ogg|oga|opus|webm|mka|aif|aiff|wma|ape)$/i;
const lyricsName = /\.lrc$/i;

const isAudio = (file: File) => file.type.startsWith('audio/') || audioName.test(file.name);
const isLyrics = (file: File) => lyricsName.test(file.name);
const isHidden = (file: File) => file.name.startsWith('.');

export const fileStem = ({ name }: File) => name.replace(/\.[^.]+$/, '').normalize('NFC').trim().toLocaleLowerCase();

const readLyrics = async (file: File): Promise<LooseLyrics> => ({ fileName: file.name, stem: fileStem(file), lyrics: await readLyricsFile(file) });

export async function sortFiles(files: readonly File[]): Promise<Intake> {
	const visible = files.filter((file) => !isHidden(file));
	const audio = visible.filter((file) => isAudio(file) && !isLyrics(file));
	const lyrics = await Promise.all(visible.filter(isLyrics).map(readLyrics));
	const byStem = new Map(lyrics.map((entry) => [entry.stem, entry.lyrics]));
	const audioStems = new Set(audio.map(fileStem));
	return {
		songs: audio.map((file) => ({ file, lyrics: byStem.get(fileStem(file)) ?? null })),
		looseLyrics: lyrics.filter(({ stem }) => !audioStems.has(stem)),
		unsupported: visible.length - audio.length - lyrics.length
	};
}
