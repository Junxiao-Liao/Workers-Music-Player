import type { ByteCount, StorageEnv } from './storage.type';

const DEFAULT_LIMIT_BYTES = 9_000_000_000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const COARSE_STEPS = 512;

export const coarseStepOf = (limitBytes: ByteCount): ByteCount => Math.ceil(limitBytes / COARSE_STEPS);

export const TRASH_DAYS = 30;
export const ACTIVITY_DAYS = 30;

export const hoursBefore = (now: Date, hours: number): Date => new Date(now.getTime() - hours * HOUR_MS);
export const daysBefore = (now: Date, days: number): Date => new Date(now.getTime() - days * DAY_MS);
export const daysAfter = (now: Date, days: number): Date => daysBefore(now, -days);

export const storageLimitOf = ({ STORAGE_LIMIT_BYTES }: Pick<StorageEnv, 'STORAGE_LIMIT_BYTES'>): ByteCount => {
	const configured = Number(STORAGE_LIMIT_BYTES);
	return Number.isSafeInteger(configured) && configured > 0 ? configured : DEFAULT_LIMIT_BYTES;
};
