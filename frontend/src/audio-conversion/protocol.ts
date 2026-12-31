import type { CodecPreference, ConversionProgress, ConversionResult } from './domain';

export type ConversionRequest = {
	file: File;
	codecs: CodecPreference;
};

export type ConversionMessage =
	| { type: 'progress'; progress: ConversionProgress }
	| { type: 'settled'; result: ConversionResult };
