import { and, eq, getTableColumns, isNull, like, or, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { sortKeyOf } from '../shared/sort-key';
import type { Id } from '../shared/shared.type';
import { isEditableBy, isReadableBy, type Viewer } from '../tenants/library-scope';
import { artists, trackArtists } from '../artists/artists.orm';
import { replaceTrackArtists } from '../artists/track-artists.repository';
import { coverUrlForTrack, toTrackDto, toTrackListItemDto } from './tracks.dto';
import { loadTrackDetails } from './track-details.repository';
import { tracks, type TrackRow } from './tracks.orm';
import type { LyricsStatus, TrackDto, TrackStatus } from './tracks.type';
import type { TrackSort } from './tracks.dto';
import { trackIsAfter, trackOrder, trackPosition, type TrackPosition } from './track-paging';

const listColumns = {
	...getTableColumns(tracks),
	lyricsLrc: sql<null>`null`
};

export type ListTracksInput = {
	viewer: Viewer;
	libraryId?: Id<'tenant'> | undefined;
	q?: string | undefined;
	includePending: boolean;
	sort: TrackSort;
	limit: number;
	after?: TrackPosition | undefined;
};

export type ListTracksResult = {
	items: TrackDto[];
	next: TrackPosition | null;
};

export type TracksRepository = {
	listTracks(input: ListTracksInput): Promise<ListTracksResult>;
	findById(trackId: Id<'track'>, tenantId: Id<'tenant'>): Promise<TrackDto | null>;
	findRowById(trackId: Id<'track'>, tenantId: Id<'tenant'>): Promise<TrackRow | null>;
	createTrack(input: CreateTrackInput): Promise<TrackDto>;
	finalizeTrack(input: FinalizeTrackRepoInput): Promise<TrackDto>;
	updateTrack(input: UpdateTrackRepoInput): Promise<TrackDto>;
	setLyrics(input: SetLyricsRepoInput): Promise<TrackDto>;
	clearLyrics(trackId: Id<'track'>, tenantId: Id<'tenant'>, now: Date): Promise<TrackDto>;
	setCover(trackId: Id<'track'>, tenantId: Id<'tenant'>, coverR2Key: string | null, now: Date): Promise<TrackDto | null>;
	softDelete(trackId: Id<'track'>, tenantId: Id<'tenant'>, now: Date): Promise<TrackDto | null>;
};

export type CreateTrackInput = {
	id: Id<'track'>;
	tenantId: Id<'tenant'>;
	uploaderId: Id<'user'>;
	title: string;
	artistNames: string[];
	album: string | null;
	contentType: string;
	sizeBytes: number;
	durationMs?: number | null;
	audioHash: string | null;
	originalSha256: string | null;
	audioR2Key: string;
	coverR2Key: string | null;
	now: Date;
};

export type FinalizeTrackRepoInput = {
	trackId: Id<'track'>;
	tenantId: Id<'tenant'>;
	durationMs: number;
	lyricsLrc: string | null;
	lyricsStatus: LyricsStatus;
	trackNumber: number | null;
	genre: string | null;
	year: number | null;
	now: Date;
};

export type UpdateTrackRepoInput = {
	trackId: Id<'track'>;
	tenantId: Id<'tenant'>;
	patch: {
		title?: string;
		artistNames?: string[];
		album?: string | null;
		trackNumber?: number | null;
		genre?: string | null;
		year?: number | null;
		durationMs?: number | null;
	};
	now: Date;
};

export type SetLyricsRepoInput = {
	trackId: Id<'track'>;
	tenantId: Id<'tenant'>;
	lyricsLrc: string;
	lyricsStatus: LyricsStatus;
	now: Date;
};

export function createTracksRepository(db: Db): TracksRepository {
	return {
		listTracks: async (input) => {
			const isReady = sql`+${tracks.status} = ${'ready' satisfies TrackStatus}`;
			const conditions = [
				isReadableBy(tracks.tenantId, input.viewer),
				isNull(tracks.deletedAt),
				input.includePending ? or(isReady, isEditableBy(tracks.tenantId, input.viewer))! : isReady
			];

			if (input.libraryId) {
				conditions.push(eq(tracks.tenantId, input.libraryId));
			}

			if (input.q) {
				const pattern = `%${input.q}%`;
				conditions.push(or(like(tracks.title, pattern), like(tracks.album, pattern), sql`EXISTS (
					SELECT 1 FROM ${trackArtists}
					INNER JOIN ${artists} ON ${artists.id} = ${trackArtists.artistId}
					WHERE ${trackArtists.trackId} = ${tracks.id}
						AND ${artists.deletedAt} IS NULL
						AND ${artists.name} LIKE ${pattern}
				)`)!);
			}

			if (input.after) {
				conditions.push(trackIsAfter(input.sort, input.after));
			}

			const rows = await db
				.select(listColumns)
				.from(tracks)
				.where(and(...conditions))
				.orderBy(...trackOrder(input.sort))
				.limit(input.limit + 1);
			const page = rows.slice(0, input.limit);
			const last = page.at(-1);
			const detailsOf = await loadTrackDetails(db, page);

			return {
				items: page.map((row) => toTrackListItemDto(row, coverUrlForTrack(row), detailsOf(row))),
				next: last && rows.length > input.limit ? trackPosition(input.sort, { ...last, ...detailsOf(last) }) : null
			};
		},

		findById: async (trackId, tenantId) => {
			const rows = await db
				.select()
				.from(tracks)
				.where(and(eq(tracks.id, trackId), eq(tracks.tenantId, tenantId), isNull(tracks.deletedAt)))
				.limit(1);

			return rows[0] ? (await toDtos([rows[0]]))[0]! : null;
		},

		findRowById: async (trackId, tenantId) => {
			const rows = await db
				.select()
				.from(tracks)
				.where(and(eq(tracks.id, trackId), eq(tracks.tenantId, tenantId), isNull(tracks.deletedAt)))
				.limit(1);
			return rows[0] ?? null;
		},

		createTrack: async (input) => {
			const row: typeof tracks.$inferInsert = {
				id: input.id,
				tenantId: input.tenantId,
				uploaderId: input.uploaderId,
				title: input.title,
				titleKey: sortKeyOf(input.title),
				album: input.album,
				contentType: input.contentType,
				sizeBytes: input.sizeBytes,
				durationMs: input.durationMs ?? null,
				audioHash: input.audioHash,
				originalSha256: input.originalSha256,
				audioR2Key: input.audioR2Key,
				coverR2Key: input.coverR2Key,
				status: 'pending',
				lyricsStatus: 'none',
				createdAt: input.now,
				updatedAt: input.now
			};
			await db.insert(tracks).values(row);
			await replaceTrackArtists(db, input.id, input.tenantId, input.artistNames, input.now);
			const created = await db
				.select()
				.from(tracks)
				.where(eq(tracks.id, input.id))
				.limit(1);
			const dto = (await toDtos(created))[0]!;
			return dto;
		},

		finalizeTrack: async (input) => {
			await db
				.update(tracks)
				.set({
					status: 'ready',
					durationMs: input.durationMs,
					lyricsLrc: input.lyricsLrc,
					lyricsStatus: input.lyricsStatus,
					trackNumber: input.trackNumber,
					genre: input.genre,
					year: input.year,
					updatedAt: input.now
				})
				.where(and(eq(tracks.id, input.trackId), eq(tracks.tenantId, input.tenantId)));
			const updated = await db
				.select()
				.from(tracks)
				.where(and(eq(tracks.id, input.trackId), eq(tracks.tenantId, input.tenantId)))
				.limit(1);
			return (await toDtos(updated))[0]!;
		},

		updateTrack: async (input) => {
			const set: Record<string, unknown> = { updatedAt: input.now };
			if (input.patch.title !== undefined) {
				set.title = input.patch.title;
				set.titleKey = sortKeyOf(input.patch.title);
			}
			if (input.patch.album !== undefined) set.album = input.patch.album;
			if (input.patch.trackNumber !== undefined) set.trackNumber = input.patch.trackNumber;
			if (input.patch.genre !== undefined) set.genre = input.patch.genre;
			if (input.patch.year !== undefined) set.year = input.patch.year;
			if (input.patch.durationMs !== undefined) set.durationMs = input.patch.durationMs;

			await db
				.update(tracks)
				.set(set as never)
				.where(and(eq(tracks.id, input.trackId), eq(tracks.tenantId, input.tenantId)));
			if (input.patch.artistNames !== undefined) {
				await replaceTrackArtists(
					db,
					input.trackId,
					input.tenantId,
					input.patch.artistNames,
					input.now
				);
			}
			const updated = await db
				.select()
				.from(tracks)
				.where(and(eq(tracks.id, input.trackId), eq(tracks.tenantId, input.tenantId)))
				.limit(1);
			return (await toDtos(updated))[0]!;
		},

		setLyrics: async (input) => {
			await db
				.update(tracks)
				.set({
					lyricsLrc: input.lyricsLrc,
					lyricsStatus: input.lyricsStatus,
					updatedAt: input.now
				})
				.where(and(eq(tracks.id, input.trackId), eq(tracks.tenantId, input.tenantId)));
			const updated = await db
				.select()
				.from(tracks)
				.where(and(eq(tracks.id, input.trackId), eq(tracks.tenantId, input.tenantId)))
				.limit(1);
			return (await toDtos(updated))[0]!;
		},

		clearLyrics: async (trackId, tenantId, now) => {
			await db
				.update(tracks)
				.set({
					lyricsLrc: null,
					lyricsStatus: 'none',
					updatedAt: now
				})
				.where(and(eq(tracks.id, trackId), eq(tracks.tenantId, tenantId)));
			const updated = await db
				.select()
				.from(tracks)
				.where(and(eq(tracks.id, trackId), eq(tracks.tenantId, tenantId)))
				.limit(1);
			return (await toDtos(updated))[0]!;
		},

		setCover: async (trackId, tenantId, coverR2Key, now) => {
			const rows = await db
				.update(tracks)
				.set({ coverR2Key, updatedAt: now })
				.where(and(eq(tracks.id, trackId), eq(tracks.tenantId, tenantId), isNull(tracks.deletedAt)))
				.returning();
			return rows[0] ? (await toDtos([rows[0]]))[0]! : null;
		},

		softDelete: async (trackId, tenantId, now) => {
			const rows = await db
				.update(tracks)
				.set({ deletedAt: now, updatedAt: now })
				.where(and(eq(tracks.id, trackId), eq(tracks.tenantId, tenantId), isNull(tracks.deletedAt)))
				.returning();
			return rows[0] ? (await toDtos([rows[0]]))[0]! : null;
		}
	};

	async function toDtos(rows: readonly TrackRow[]): Promise<TrackDto[]> {
		const detailsOf = await loadTrackDetails(db, rows);
		return rows.map((row) => toTrackDto(row, coverUrlForTrack(row), detailsOf(row)));
	}
}
