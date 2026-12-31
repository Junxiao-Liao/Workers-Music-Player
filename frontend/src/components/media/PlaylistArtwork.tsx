import { Artwork } from '../../ui';
import { useArtworkSize } from './useArtworkSize';

export function PlaylistArtwork({ name, size, mobileSize }: { name: string; size: number; mobileSize?: number }) {
	return <Artwork name={name} alt={name} size={useArtworkSize(size, mobileSize)} />;
}
