import type { Id } from '../../shared/shared.type';
import type { TrackDto } from '../../tracks/tracks.type';
import type { AdminListQuery } from '../admin.type';

export type SongDto = TrackDto & {
	tenantName: string;
	tenantDeleted: boolean;
	isDeleted: boolean;
	audioR2Key: string;
};

export type SongListQuery = AdminListQuery & {
	tenantId?: Id<'tenant'> | undefined;
};

export type DeleteSongsInput = {
	trackIds: Id<'track'>[];
};

export type DeleteSongsResult = {
	deletedCount: number;
	freedBytes: number;
	r2KeysDeleted: number;
	r2KeysRetained: number;
};

