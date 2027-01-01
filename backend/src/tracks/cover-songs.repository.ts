import { inArray, sql } from 'drizzle-orm';
import { loadArtistsByTrackIds } from '../artists/track-artists.repository';
import type { Db } from '../db';
import { collectInBatches } from '../db/batch';
import { coverUrlForTrack } from './tracks.dto';
import { tracks } from './tracks.orm';
import type { CoverSong } from './tracks.type';

export const coverIdentity = sql`coalesce(${tracks.coverR2Key}, nullif(${tracks.album}, ''), ${tracks.title})`;

export async function loadCoverSongs(db: Db, trackIds: readonly string[]): Promise<ReadonlyMap<string, CoverSong>> {
	const ids = [...new Set(trackIds)];
	const [rows, artists] = await Promise.all([
		collectInBatches(ids, (batch) =>
			db
				.select({ id: tracks.id, title: tracks.title, album: tracks.album, coverR2Key: tracks.coverR2Key })
				.from(tracks)
				.where(inArray(tracks.id, batch))
		),
		loadArtistsByTrackIds(db, ids)
	]);
	return new Map(
		rows.map((row) => [row.id, { title: row.title, album: row.album, artists: artists.get(row.id) ?? [], coverUrl: coverUrlForTrack(row) }])
	);
}
