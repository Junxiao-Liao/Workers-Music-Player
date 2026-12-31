import { createDb } from '../db';
import { createActivityRepository } from './activity.repository';
import { createObjectStore } from './object-store';
import { reconcileNextPage } from './reconcile';
import { createSongPurge, trashedBefore, unfinishedBefore } from './song-purge';
import { ACTIVITY_DAYS, daysBefore, TRASH_DAYS } from './storage.policy';
import type { StorageEnv } from './storage.type';

const SONGS_PER_RUN = 50;
const OBJECTS_PER_RUN = 50;
const ACTIVITY_PER_RUN = 500;
const LISTED_OBJECTS_PER_RUN = 500;
const UNFINISHED_UPLOAD_DAYS = 1;

type MaintenanceTask = {
	name: string;
	run: () => Promise<unknown>;
};

const failureOf = async ({ name, run }: MaintenanceTask): Promise<string | null> => {
	try {
		await run();
		return null;
	} catch (error) {
		console.error('Storage maintenance failed', { task: name, error });
		return name;
	}
};

const runInOrder = (tasks: readonly MaintenanceTask[]): Promise<string[]> =>
	tasks.reduce<Promise<string[]>>(async (previous, task) => {
		const failures = await previous;
		const failure = await failureOf(task);
		return failure ? [...failures, failure] : failures;
	}, Promise.resolve([]));

export async function maintainStorage(env: StorageEnv & { DB: D1Database }, now: Date): Promise<void> {
	const db = createDb(env.DB);
	const activity = createActivityRepository(db);
	const store = createObjectStore({ db, env, now: () => now });
	const purge = createSongPurge({ db, store, activity });
	const bySystem = { actorId: null, limit: SONGS_PER_RUN, now };

	const failures = await runInOrder([
		{
			name: 'trash',
			run: () => purge({ ...bySystem, selection: trashedBefore(daysBefore(now, TRASH_DAYS)), reason: 'trash_expired' })
		},
		{
			name: 'unfinished_uploads',
			run: () =>
				purge({ ...bySystem, selection: unfinishedBefore(daysBefore(now, UNFINISHED_UPLOAD_DAYS)), reason: 'upload_unfinished' })
		},
		{ name: 'abandoned_files', run: () => store.freeAbandoned({ now, limit: OBJECTS_PER_RUN }) },
		{ name: 'activity', run: () => activity.purgeBefore(daysBefore(now, ACTIVITY_DAYS), ACTIVITY_PER_RUN) },
		{ name: 'reconcile', run: () => reconcileNextPage({ db, r2: env.R2, now, limit: LISTED_OBJECTS_PER_RUN }) }
	]);

	if (failures.length > 0) {
		await activity.record(
			failures.map((reason) => ({ kind: 'failure', actorId: null, tenantId: null, trackId: null, title: null, sizeBytes: null, reason: `maintenance_${reason}` })),
			now
		);
		throw new Error(`Storage maintenance failed: ${failures.join(', ')}`);
	}
}
