import { closeSync, copyFileSync, openSync, readFileSync, statSync, truncateSync, writeFileSync, writeSync } from 'node:fs';
import path from 'node:path';
import { ffmpeg } from './ffmpeg';

export const fixtureDuration = 8;

export const fixtureTags = {
	title: 'Harbour Lights',
	artist: 'Test Ensemble',
	album: 'Synthetic Evenings',
	track: '7',
	date: '2019',
	genre: 'Ambient'
};

const mixedMaterial = (channelExpressions: [string, string], duration = fixtureDuration): string[] => [
	'-f', 'lavfi', '-i',
	`aevalsrc='${channelExpressions.join('|')}':s=96000:d=${duration}`,
	'-f', 'lavfi', '-i', `anoisesrc=color=pink:amplitude=0.5:seed=7:sample_rate=96000:duration=${duration}`,
	'-f', 'lavfi', '-i', `anoisesrc=color=pink:amplitude=0.5:seed=11:sample_rate=96000:duration=${duration}`,
	'-filter_complex',
	`[1:a][2:a]join=inputs=2:channel_layout=stereo,tremolo=f=3:d=0.8[noise];[0:a][noise]amix=inputs=2:normalize=0,alimiter=limit=0.9:level=0,atrim=end=${duration}`
];

const voices: [string, string] = [
	'0.12*sin(2*PI*196*t)*(1+sin(2*PI*2*t))+0.08*sin(2*PI*(700+40*t)*t)',
	'0.12*sin(2*PI*247*t)*(1+cos(2*PI*2*t))+0.08*sin(2*PI*(900+30*t)*t)'
];

const tagArguments = Object.entries({ ...fixtureTags, lyrics: 'First line\nSecond line' }).flatMap(([key, value]) => [
	'-metadata',
	`${key}=${value}`
]);

const withCover = (cover: string): string[] => [
	'-i', cover, '-map', '0:a', '-map', '1:v', '-c:v', 'copy', '-disposition:v', 'attached_pic', ...tagArguments
];

export type Fixtures = Record<
	| 'wav44Stereo' | 'wav48Mono' | 'wav96Stereo' | 'wavTiny' | 'flacTagged' | 'flacDamaged' | 'flacTruncated' | 'wavTruncated'
	| 'mp3High' | 'mp3Low' | 'm4aHigh' | 'm4aLow' | 'oggOpus' | 'webmOpus' | 'oggVorbis' | 'garbage',
	string
>;

const damageMiddle = (source: string, target: string): string => {
	copyFileSync(source, target);
	const { size } = statSync(target);
	const file = openSync(target, 'r+');
	writeSync(file, Buffer.alloc(Math.floor(size * 0.6), 0x5a), 0, undefined, Math.floor(size * 0.35));
	closeSync(file);
	return target;
};

const truncateCopy = (source: string, target: string): string => {
	copyFileSync(source, target);
	truncateSync(target, Math.floor(statSync(target).size * 0.6));
	return target;
};

export const createFixtures = (directory: string): Fixtures => {
	const at = (name: string): string => path.join(directory, name);
	const master = at('master.wav');
	const cover = at('cover.jpg');
	ffmpeg(...mixedMaterial(voices), '-c:a', 'pcm_s24le', master);
	ffmpeg('-f', 'lavfi', '-i', 'testsrc2=size=1400x1000:rate=1', '-frames:v', '1', '-q:v', '2', cover);
	const encode = (name: string, ...args: string[]): string => {
		ffmpeg('-i', master, ...args, at(name));
		return at(name);
	};
	const flacTagged = encode('tagged.flac', ...withCover(cover), '-ar', '44100', '-c:a', 'flac', '-sample_fmt', 's16');
	const garbage = at('garbage.mp3');
	writeFileSync(garbage, Buffer.alloc(200_000, 0x5a));
	const wav44Stereo = encode('stereo-44.wav', '-ar', '44100', '-c:a', 'pcm_s16le');
	return {
		wav44Stereo,
		wavTruncated: truncateCopy(wav44Stereo, at('truncated.wav')),
		wav48Mono: encode('mono-48.wav', '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s24le'),
		wav96Stereo: encode('stereo-96.wav', '-c:a', 'pcm_s24le'),
		wavTiny: encode('tiny.wav', '-t', '0.05', '-ac', '1', '-ar', '11025', '-c:a', 'pcm_s16le'),
		flacTagged,
		flacDamaged: damageMiddle(flacTagged, at('damaged.flac')),
		flacTruncated: truncateCopy(flacTagged, at('truncated.flac')),
		mp3High: encode('high.mp3', ...withCover(cover), '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '320k', '-write_id3v1', '1'),
		mp3Low: encode('low.mp3', ...withCover(cover), '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', '-write_id3v1', '1'),
		m4aHigh: encode('high.m4a', ...withCover(cover), '-ar', '44100', '-c:a', 'aac', '-b:a', '256k'),
		m4aLow: encode('low.m4a', ...withCover(cover), '-ar', '44100', '-c:a', 'aac', '-b:a', '128k'),
		oggOpus: encode('small.opus', ...tagArguments, '-c:a', 'libopus', '-b:a', '96k', '-f', 'ogg'),
		webmOpus: encode('small.webm', ...tagArguments, '-c:a', 'libopus', '-b:a', '96k'),
		oggVorbis: encode('small.ogg', ...tagArguments, '-ar', '44100', '-c:a', 'libvorbis', '-b:a', '96k'),
		garbage
	};
};

export const sizeOf = (file: string): number => readFileSync(file).length;
