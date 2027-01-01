import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { collectInBatches } from '../db/batch';
import { loadCoverSongs } from '../tracks/cover-songs.repository';
import { tracks } from '../tracks/tracks.orm';
import type { CoverSong, TrackStatus } from '../tracks/tracks.type';
import { trackArtists } from './artists.orm';

const bestCovered = (db: Db, artistIds: string[]) => {
	const ranked = db
		.select({
			artistId: trackArtists.artistId,
			trackId: trackArtists.trackId,
			rank: sql<number>`row_number() over (partition by ${trackArtists.artistId} order by ${tracks.coverR2Key} is null, coalesce(${tracks.album}, '') = '', ${tracks.titleKey}, ${tracks.id})`.as('rank')
		})
		.from(trackArtists)
		.innerJoin(tracks, eq(tracks.id, trackArtists.trackId))
		.where(and(inArray(trackArtists.artistId, artistIds), eq(tracks.status, 'ready' satisfies TrackStatus), isNull(tracks.deletedAt)))
		.as('ranked');
	return db.select({ artistId: ranked.artistId, trackId: ranked.trackId }).from(ranked).where(eq(ranked.rank, 1)).orderBy(asc(ranked.artistId));
};

export async function loadArtistCovers(db: Db, artistIds: readonly string[]): Promise<ReadonlyMap<string, CoverSong>> {
	const chosen = await collectInBatches(artistIds, (batch) => bestCovered(db, batch));
	const songs = await loadCoverSongs(db, chosen.map(({ trackId }) => trackId));
	return new Map(
		chosen.flatMap(({ artistId, trackId }) => {
			const song = songs.get(trackId);
			return song ? [[artistId, song] as const] : [];
		})
	);
}
