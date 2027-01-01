import { z } from 'zod';
import type { Sha256Hex } from './storage.type';

export const sha256Schema = z
	.string()
	.regex(/^[0-9a-f]{64}$/, 'Must be a SHA-256 hash.')
	.transform((value) => value as Sha256Hex);

export const pageQuerySchema = z.object({
	limit: z.coerce.number().int().positive().max(100).default(50),
	cursor: z.string().optional()
});

export const uploadSpaceQuerySchema = z.object({
	sizeBytes: z.coerce.number().int().positive()
});

export const duplicateQuerySchema = z.object({
	originalSha256: sha256Schema
});

export const reuseSongSchema = z.object({
	originalSha256: sha256Schema,
	title: z.string().trim().min(1).optional(),
	artistNames: z.array(z.string().trim().min(1)).optional(),
	album: z.string().trim().min(1).nullable().optional()
});

export const uploadSongQuerySchema = z.object({
	sha256: sha256Schema,
	originalSha256: sha256Schema,
	title: z.string().trim().min(1),
	artistNames: z
		.union([z.string(), z.array(z.string())])
		.optional()
		.transform((value) => [value ?? []].flat().map((name) => name.trim()).filter(Boolean)),
	album: z.string().trim().min(1).optional()
});
