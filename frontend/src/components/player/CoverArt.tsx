import type { TrackDto } from '../../api/client';
import { artworkName } from '../../domain/artwork-name';
import { Artwork } from '../../ui';
import { useArtworkSize } from '../media/useArtworkSize';

type CoverArtProps = {
	track: TrackDto;
	size?: number;
	mobileSize?: number;
};

export function CoverArt({ track, size = 56, mobileSize }: CoverArtProps) {
	return <Artwork src={track.coverUrl} name={artworkName(track)} alt={track.title} size={useArtworkSize(size, mobileSize)} />;
}
