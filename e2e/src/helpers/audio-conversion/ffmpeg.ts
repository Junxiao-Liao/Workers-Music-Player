import { execFileSync } from 'node:child_process';

export const analysisRate = 48_000;

export type ProbedStream = {
	codec_name: string;
	codec_type: 'audio' | 'video';
	sample_rate?: string;
	channels?: number;
};

export type ProbedFile = {
	streams: ProbedStream[];
	format: { duration: string; format_name: string; tags?: Record<string, string> };
};

export const ffmpeg = (...args: string[]): Buffer =>
	execFileSync('ffmpeg', ['-v', 'error', '-y', '-bitexact', ...args], { maxBuffer: 2 ** 30 });

export const probe = (path: string): ProbedFile =>
	JSON.parse(
		execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path], { encoding: 'utf8' })
	) as ProbedFile;

export const decodeErrors = (path: string): string =>
	execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', path, '-f', 'null', '-'], { encoding: 'utf8' });

export const decodePcm = (path: string, channels: 1 | 2): Float32Array => {
	const bytes = ffmpeg(
		'-i', path, '-map', '0:a:0', '-ac', String(channels), '-ar', String(analysisRate), '-f', 'f32le', 'pipe:1'
	);
	return new Float32Array(new Uint8Array(bytes).buffer);
};

export const decodedAudioHash = (path: string): string =>
	ffmpeg('-i', path, '-map', '0:a:0', '-f', 'md5', 'pipe:1').toString().trim();
