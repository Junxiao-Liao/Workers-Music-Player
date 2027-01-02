import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { batchValues, collectInBatches } from '../db/batch';
import { createId } from '../shared/id';
import { sortKeyOf } from '../shared/sort-key';
import type { Id } from '../shared/shared.type';
import { refreshArtistKeys } from './artist-keys.repository';
import { artists, trackArtists } from './artists.orm';
import type { ArtistDto } from './artists.type';
import { artistNameKey, dedupeArtistNames } from './artists.util';

const ARTIST_ROWS_PER_INSERT = 14;
const TRACK_ARTIST_ROWS_PER_INSERT = 20;

export async function loadArtistsByTrackIds(
	db: Db,
	trackIds: readonly string[]
): Promise<Map<string, ArtistDto[]>> {
	if (trackIds.length === 0) return new Map();

	const rows = await collectInBatches([...new Set(trackIds)], async (batch) =>
		db
			.select({
				trackId: trackArtists.trackId,
				id: artists.id,
				name: artists.name
			})
			.from(trackArtists)
			.innerJoin(artists, eq(artists.id, trackArtists.artistId))
			.where(and(inArray(trackArtists.trackId, batch), isNull(artists.deletedAt)))
			.orderBy(asc(trackArtists.trackId), asc(trackArtists.position))
	);

	const map = new Map<string, ArtistDto[]>();
	for (const row of rows) {
		const list = map.get(row.trackId) ?? [];
		list.push({ id: row.id as Id<'artist'>, name: row.name });
		map.set(row.trackId, list);
	}
	return map;
}

export async function replaceTrackArtists(
	db: Db,
	trackId: Id<'track'>,
	tenantId: Id<'tenant'>,
	names: readonly string[],
	now: Date
): Promise<void> {
	const artistIds = await upsertArtists(db, tenantId, names, now);
	const links = artistIds.map((artistId, position) => ({ trackId, artistId, position, createdAt: now }));
	await db.batch([
		db.delete(trackArtists).where(eq(trackArtists.trackId, trackId)),
		...batchValues(links, TRACK_ARTIST_ROWS_PER_INSERT).map((rows) => db.insert(trackArtists).values(rows)),
		refreshArtistKeys(db, [trackId])
	]);
}

async function upsertArtists(
	db: Db,
	tenantId: Id<'tenant'>,
	names: readonly string[],
	now: Date
): Promise<string[]> {
	const values = dedupeArtistNames(names).map((name) => ({
		id: createId('art_'),
		tenantId,
		name,
		nameKey: artistNameKey(name),
		sortKey: sortKeyOf(name),
		createdAt: now,
		updatedAt: now
	}));
	const saved = await collectInBatches(
		values,
		(batch) =>
			db
				.insert(artists)
				.values(batch)
				.onConflictDoUpdate({
					target: [artists.tenantId, artists.nameKey],
					set: {
						deletedAt: null,
						sortKey: sql`excluded.sort_key`,
						updatedAt: sql`case when ${artists.deletedAt} is null then ${artists.updatedAt} else excluded.updated_at end`
					}
				})
				.returning({ id: artists.id, nameKey: artists.nameKey }),
		ARTIST_ROWS_PER_INSERT
	);
	const idByNameKey = new Map(saved.map((artist) => [artist.nameKey, artist.id]));
	return values.map(({ nameKey, id }) => idByNameKey.get(nameKey) ?? id);
}
