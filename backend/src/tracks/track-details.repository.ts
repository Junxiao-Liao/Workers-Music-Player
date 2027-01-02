import { sql } from 'drizzle-orm';
import { loadArtistsByTrackIds } from '../artists/track-artists.repository';
import type { Db } from '../db';
import { listed } from '../db/listed';
import { tenants } from '../tenants/tenants.orm';
import type { TrackRow } from './tracks.orm';
import type { TrackDetails } from './tracks.type';

type DescribedTrack = Pick<TrackRow, 'id' | 'tenantId'>;

const loadLibraryNames = async (db: Db, libraryIds: readonly string[]): Promise<ReadonlyMap<string, string>> => {
	if (libraryIds.length === 0) return new Map();
	const rows = await db
		.select({ id: tenants.id, name: tenants.name })
		.from(tenants)
		.where(sql`${tenants.id} in ${listed(libraryIds)}`);
	return new Map(rows.map(({ id, name }) => [id, name]));
};

export async function loadTrackDetails(db: Db, rows: readonly DescribedTrack[]): Promise<(track: DescribedTrack) => TrackDetails> {
	const [libraryNames, artists] = await Promise.all([
		loadLibraryNames(db, [...new Set(rows.map(({ tenantId }) => tenantId))]),
		loadArtistsByTrackIds(db, rows.map(({ id }) => id))
	]);
	return ({ id, tenantId }) => ({ libraryName: libraryNames.get(tenantId) ?? '', artists: artists.get(id) ?? [] });
}
