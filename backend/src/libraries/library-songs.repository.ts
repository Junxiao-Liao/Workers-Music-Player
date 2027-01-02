import { and, eq, isNull, or, sql, type SQL } from 'drizzle-orm';
import { refreshArtistKeys } from '../artists/artist-keys.repository';
import { artists, trackArtists } from '../artists/artists.orm';
import type { Db } from '../db';
import { listed } from '../db/listed';
import { createId } from '../shared/id';
import type { Id } from '../shared/shared.type';
import { toUnixTimestampSeconds } from '../shared/time';
import { isReadableBy, type Viewer } from '../tenants/library-scope';
import { tracks, type TrackRow } from '../tracks/tracks.orm';
import type { TrackStatus } from '../tracks/tracks.type';
import type { IdentifiedSong } from './song-identity';

export type SourceSong = IdentifiedSong & Pick<TrackRow, 'id'>;

export type CopiedSong = Pick<TrackRow, 'id' | 'title'>;

export type CopySongsInput = {
	libraryId: Id<'tenant'>;
	uploaderId: Id<'user'>;
	sourceIds: readonly string[];
	now: Date;
};

export type LibrarySongsRepository = {
	findSources(input: { viewer: Viewer; trackIds: readonly string[] }): Promise<SourceSong[]>;
	findPresent(input: { libraryId: Id<'tenant'>; identities: readonly string[] }): Promise<IdentifiedSong[]>;
	copy(input: CopySongsInput): Promise<CopiedSong[]>;
};

const identityColumns = {
	audioHash: tracks.audioHash,
	originalSha256: tracks.originalSha256,
	audioR2Key: tracks.audioR2Key
};

const isReady = and(eq(tracks.status, 'ready' satisfies TrackStatus), isNull(tracks.deletedAt));

export function createLibrarySongsRepository(db: Db): LibrarySongsRepository {
	const creditedArtists = async (sourceIds: readonly string[]) => {
		const rows = await db
			.select({ name: artists.name, nameKey: artists.nameKey, sortKey: artists.sortKey })
			.from(artists)
			.innerJoin(trackArtists, eq(trackArtists.artistId, artists.id))
			.where(and(sql`${trackArtists.trackId} in ${listed(sourceIds)}`, isNull(artists.deletedAt)))
			.groupBy(artists.nameKey);
		return rows.map((artist) => ({ ...artist, id: createId<'artist'>('art_') }));
	};

	const insertArtists = (libraryId: Id<'tenant'>, credited: Awaited<ReturnType<typeof creditedArtists>>, stamp: number) =>
		db
			.insert(artists)
			.select(
				sql`select value ->> 'id', ${libraryId}, value ->> 'name', value ->> 'nameKey', value ->> 'sortKey', ${stamp}, ${stamp}, null
					from json_each(${JSON.stringify(credited)}) where true`
			)
			.onConflictDoUpdate({ target: [artists.tenantId, artists.nameKey], set: { deletedAt: null } });

	const insertTracks = ({ libraryId, uploaderId }: CopySongsInput, copies: SQL, stamp: number) =>
		db.insert(tracks).select(sql`
			select copy.value ->> 'id', ${libraryId}, ${uploaderId}, source.title, source.title_key, source.artist_key, source.album,
				source.duration_ms, source.content_type, source.size_bytes, source.track_number, source.genre, source.year,
				source.lyrics_lrc, source.lyrics_status, source.audio_hash, source.original_sha256, source.audio_r2_key,
				source.cover_r2_key, 'ready', ${stamp}, ${stamp}, null
			from ${copies} as copy inner join ${tracks} as source on source.id = copy.value ->> 'sourceId'
			where source.status = 'ready' and source.deleted_at is null
				and not exists (
					select 1 from ${tracks} as present
					where present.audio_r2_key = source.audio_r2_key and present.tenant_id = ${libraryId}
						and present.status = 'ready' and present.deleted_at is null
				)
		`).returning({ id: tracks.id, title: tracks.title });

	const linkArtists = (libraryId: Id<'tenant'>, copies: SQL, stamp: number) =>
		db.insert(trackArtists).select(sql`
			select copied.id, credited.id, credit.position, ${stamp}
			from ${copies} as copy
			inner join ${tracks} as copied on copied.id = copy.value ->> 'id'
			inner join ${trackArtists} as credit on credit.track_id = copy.value ->> 'sourceId'
			inner join ${artists} as original on original.id = credit.artist_id and original.deleted_at is null
			inner join ${artists} as credited on credited.tenant_id = ${libraryId} and credited.name_key = original.name_key
		`);

	return {
		findSources: ({ viewer, trackIds }) =>
			db
				.select({ id: tracks.id, ...identityColumns })
				.from(tracks)
				.where(and(sql`${tracks.id} in ${listed(trackIds)}`, isReadableBy(tracks.tenantId, viewer), isReady)),
		findPresent: ({ libraryId, identities }) => {
			const known = listed(identities);
			return db
				.select(identityColumns)
				.from(tracks)
				.where(
					and(
						eq(tracks.tenantId, libraryId),
						isReady,
						or(
							sql`${tracks.audioHash} in ${known}`,
							sql`${tracks.originalSha256} in ${known}`,
							sql`${tracks.audioR2Key} in ${known}`
						)
					)
				);
		},
		copy: async (input) => {
			const stamp = toUnixTimestampSeconds(input.now);
			const pairs = input.sourceIds.map((sourceId) => ({ id: createId<'track'>('trk_'), sourceId }));
			const copies = sql`json_each(${JSON.stringify(pairs)})`;
			const credited = await creditedArtists(input.sourceIds);
			const [, copied] = await db.batch([
				insertArtists(input.libraryId, credited, stamp),
				insertTracks(input, copies, stamp),
				linkArtists(input.libraryId, copies, stamp),
				refreshArtistKeys(db, pairs.map(({ id }) => id))
			]);
			return copied;
		}
	};
}
