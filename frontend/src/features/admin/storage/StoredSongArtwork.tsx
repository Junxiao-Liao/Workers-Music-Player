import { artworkName } from '../../../domain/artwork-name';
import { Artwork } from '../../../ui';
import { useRowArtSize } from '../../songs/useRowArtSize';

type StoredSong = { title: string; album: string | null; artistNames: readonly string[]; coverUrl: string | null };

export function StoredSongArtwork({ song }: { song: StoredSong }) {
	return <Artwork src={song.coverUrl} name={artworkName(song)} artist={song.artistNames[0]} size={useRowArtSize()} />;
}
