import type { TrackRow } from '../tracks/tracks.orm';

export type IdentifiedSong = Pick<TrackRow, 'audioHash' | 'originalSha256' | 'audioR2Key'>;

export const identitiesOf = ({ audioHash, originalSha256, audioR2Key }: IdentifiedSong): string[] =>
	[audioHash, originalSha256, audioR2Key].filter((identity) => identity !== null);

export const withoutRepeats = <TSong extends IdentifiedSong>(songs: readonly TSong[], present: readonly IdentifiedSong[]): TSong[] => {
	const known = new Set(present.flatMap(identitiesOf));
	return songs.filter((song) => {
		const identities = identitiesOf(song);
		const isNew = !identities.some((identity) => known.has(identity));
		if (isNew) identities.forEach((identity) => known.add(identity));
		return isNew;
	});
};
