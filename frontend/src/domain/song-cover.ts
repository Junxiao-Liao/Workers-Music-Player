import type { TrackDto } from '../api/client';
import { artworkName } from './artwork-name';

export type SongCover = { src: string | null; name: string; artist: string | null };

export type CoverSong = Pick<TrackDto, 'album' | 'title' | 'artists' | 'coverUrl'>;

export function songCover(song: CoverSong): SongCover {
	const artist = song.artists[0]?.name.trim() || null;
	const name = artworkName(song).trim() || artist || '';
	return { src: song.coverUrl, name, artist: artist === name ? null : artist };
}

export const coverIdentity = ({ src, name }: SongCover): string => src?.split('?v=')[1] ?? src ?? name;
