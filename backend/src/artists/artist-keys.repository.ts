import { sql } from 'drizzle-orm';
import type { Db } from '../db';
import { listed } from '../db/listed';
import { tracks } from '../tracks/tracks.orm';
import { artists, trackArtists } from './artists.orm';

const artistKeyOfTrack = sql`coalesce((
	select group_concat(credit.sort_key, char(31)) from (
		select ${artists.sortKey} as sort_key
		from ${trackArtists} inner join ${artists} on ${artists.id} = ${trackArtists.artistId}
		where ${trackArtists.trackId} = ${tracks.id} and ${artists.deletedAt} is null
		order by ${trackArtists.position}
	) as credit
), '')`;

export const refreshArtistKeys = (db: Db, trackIds: readonly string[]) =>
	db
		.update(tracks)
		.set({ artistKey: artistKeyOfTrack })
		.where(sql`${tracks.id} in ${listed(trackIds)}`);
