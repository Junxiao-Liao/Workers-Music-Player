import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ffmpeg } from './audio-conversion/ffmpeg';

export type BrowserFile = { name: string; mimeType: string; buffer: Buffer };

type SongFileInput = {
	name: string;
	frequency: number;
	seconds?: number;
	tags?: Readonly<Record<string, string>>;
};

const inWorkspace = <TResult>(use: (directory: string) => TResult): TResult => {
	const directory = mkdtempSync(path.join(tmpdir(), 'workers-music-player-songs-'));
	try {
		return use(directory);
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
};

export const coverFile = (color: string): BrowserFile =>
	inWorkspace((directory) => {
		const target = path.join(directory, 'cover.png');
		ffmpeg('-f', 'lavfi', '-i', `color=${color}:s=300x300`, '-frames:v', '1', target);
		return { name: 'cover.png', mimeType: 'image/png', buffer: readFileSync(target) };
	});

export const songFile = ({ name, frequency, seconds = 3, tags = {} }: SongFileInput): BrowserFile =>
	inWorkspace((directory) => {
		const cover = path.join(directory, 'cover.png');
		const target = path.join(directory, 'song.flac');
		ffmpeg('-f', 'lavfi', '-i', 'color=teal:s=300x300', '-frames:v', '1', cover);
		ffmpeg(
			'-f', 'lavfi', '-i', `sine=frequency=${frequency}:sample_rate=44100:duration=${seconds}`,
			'-i', cover, '-map', '0:a', '-map', '1:v', '-c:v', 'copy', '-disposition:v', 'attached_pic',
			...Object.entries({ ...tags, comment: crypto.randomUUID() }).flatMap(([key, value]) => ['-metadata', `${key}=${value}`]),
			target
		);
		return { name, mimeType: 'audio/flac', buffer: readFileSync(target) };
	});

export const lyricsFile = (name: string, text: string): BrowserFile => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) });
