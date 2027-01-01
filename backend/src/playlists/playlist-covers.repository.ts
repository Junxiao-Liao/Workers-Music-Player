import { and, asc, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { collectInBatches } from '../db/batch';
import { coverIdentity, loadCoverSongs } from '../tracks/cover-songs.repository';
import { tracks } from '../tracks/tracks.orm';
import type { CoverSong, TrackStatus } from '../tracks/tracks.type';
import { playlistTracks } from './playlists.orm';

const coversPerPlaylist = 4;

const firstWithEachCover = (db: Db, playlistIds: string[]) => {
	const inOrder = sql`order by ${playlistTracks.positionFrac}, ${playlistTracks.id}`;
	const placed = db
		.select({
			playlistId: playlistTracks.playlistId,
			trackId: playlistTracks.trackId,
			place: sql<number>`row_number() over (partition by ${playlistTracks.playlistId} ${inOrder})`.as('place'),
			repeat: sql<number>`row_number() over (partition by ${playlistTracks.playlistId}, ${coverIdentity} ${inOrder})`.as('repeat')
		})
		.from(playlistTracks)
		.innerJoin(tracks, eq(tracks.id, playlistTracks.trackId))
		.where(
			and(
				inArray(playlistTracks.playlistId, playlistIds),
				isNull(playlistTracks.deletedAt),
				eq(tracks.status, 'ready' satisfies TrackStatus),
				isNull(tracks.deletedAt)
			)
		)
		.as('placed');
	const distinct = db
		.select({
			playlistId: placed.playlistId,
			trackId: placed.trackId,
			rank: sql<number>`row_number() over (partition by ${placed.playlistId} order by ${placed.place})`.as('rank')
		})
		.from(placed)
		.where(eq(placed.repeat, 1))
		.as('distinct_covers');
	return db
		.select({ playlistId: distinct.playlistId, trackId: distinct.trackId })
		.from(distinct)
		.where(lte(distinct.rank, coversPerPlaylist))
		.orderBy(asc(distinct.playlistId), asc(distinct.rank));
};

export async function loadPlaylistCovers(db: Db, playlistIds: readonly string[]): Promise<ReadonlyMap<string, CoverSong[]>> {
	const chosen = await collectInBatches(playlistIds, (batch) => firstWithEachCover(db, batch));
	const songs = await loadCoverSongs(db, chosen.map(({ trackId }) => trackId));
	return chosen.reduce((covers, { playlistId, trackId }) => {
		const song = songs.get(trackId);
		return song ? covers.set(playlistId, [...(covers.get(playlistId) ?? []), song]) : covers;
	}, new Map<string, CoverSong[]>());
}
