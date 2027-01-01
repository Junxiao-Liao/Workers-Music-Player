import type { CodecPreference, ConversionProgress, ConversionResult, IdentityResult } from './domain';

export type ConversionRequest = {
	task: 'convert';
	file: File;
	codecs: CodecPreference;
};

export type IdentityRequest = {
	task: 'identify';
	file: File;
};

export type WorkerRequest = ConversionRequest | IdentityRequest;

export type ConversionMessage =
	| { type: 'identified'; result: IdentityResult }
	| { type: 'progress'; progress: ConversionProgress }
	| { type: 'settled'; result: ConversionResult };
