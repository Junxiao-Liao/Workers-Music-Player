import { and, gt, sql } from 'drizzle-orm';
import { tracks } from '../tracks/tracks.orm';
import { playbackHistory } from './playback.orm';

const closingMs = 15_000;

export const isResumable = and(gt(playbackHistory.lastPositionMs, 0), sql`${playbackHistory.lastPositionMs} < ${tracks.durationMs} - ${closingMs}`);
