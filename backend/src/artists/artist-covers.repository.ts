import { and, asc, eq, isNull, lte, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { listed } from '../db/listed';
import { isReadableBy, type Viewer } from '../tenants/library-scope';
import { coverIdentity, loadCoverSongs } from '../tracks/cover-songs.repository';
import { tracks } from '../tracks/tracks.orm';
import type { CoverSong, TrackStatus } from '../tracks/tracks.type';
import { artists, trackArtists } from './artists.orm';

const COVERS_PER_ARTIST = 4;

const firstWithEachCover = (db: Db, viewer: Viewer, nameKeys: readonly string[]) => {
	const bestFirst = sql`order by ${tracks.coverR2Key} is null, coalesce(${tracks.album}, '') = '', ${tracks.titleKey}, ${tracks.id}`;
	const placed = db
		.select({
			nameKey: artists.nameKey,
			trackId: trackArtists.trackId,
			place: sql<number>`row_number() over (partition by ${artists.nameKey} ${bestFirst})`.as('place'),
			repeat: sql<number>`row_number() over (partition by ${artists.nameKey}, ${coverIdentity} ${bestFirst})`.as('repeat')
		})
		.from(artists)
		.innerJoin(trackArtists, eq(trackArtists.artistId, artists.id))
		.innerJoin(tracks, eq(tracks.id, trackArtists.trackId))
		.where(
			and(
				sql`${artists.nameKey} in ${listed(nameKeys)}`,
				isNull(artists.deletedAt),
				isReadableBy(artists.tenantId, viewer),
				eq(tracks.status, 'ready' satisfies TrackStatus),
				isNull(tracks.deletedAt)
			)
		)
		.as('placed');
	const distinct = db
		.select({
			nameKey: placed.nameKey,
			trackId: placed.trackId,
			rank: sql<number>`row_number() over (partition by ${placed.nameKey} order by ${placed.place})`.as('rank')
		})
		.from(placed)
		.where(eq(placed.repeat, 1))
		.as('distinct_covers');
	return db
		.select({ nameKey: distinct.nameKey, trackId: distinct.trackId })
		.from(distinct)
		.where(lte(distinct.rank, COVERS_PER_ARTIST))
		.orderBy(asc(distinct.nameKey), asc(distinct.rank));
};

export async function loadArtistCovers(db: Db, viewer: Viewer, nameKeys: readonly string[]): Promise<ReadonlyMap<string, CoverSong[]>> {
	if (nameKeys.length === 0) return new Map();
	const chosen = await firstWithEachCover(db, viewer, nameKeys);
	const songs = await loadCoverSongs(db, chosen.map(({ trackId }) => trackId));
	return chosen.reduce((covers, { nameKey, trackId }) => {
		const song = songs.get(trackId);
		return song ? covers.set(nameKey, [...(covers.get(nameKey) ?? []), song]) : covers;
	}, new Map<string, CoverSong[]>());
}
