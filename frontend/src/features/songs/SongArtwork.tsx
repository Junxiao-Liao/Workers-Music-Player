import type { TrackDto } from '../../api/client';
import { songCover } from '../../domain/song-cover';
import { Artwork, Icon, PlayingMark } from '../../ui';
import { PauseGlyph, PlayGlyph } from '../../ui/icon/glyphs';
import styles from './song-artwork.module.css';

type SongArtworkProps = {
	song: TrackDto;
	size: number | 'fill';
	look?: 'veil' | 'badge';
	current: boolean;
	playing: boolean;
};

export function SongArtwork({ song, size, look = size === 'fill' ? 'badge' : 'veil', current, playing }: SongArtworkProps) {
	const active = current && playing;
	return (
		<span aria-hidden className={styles.frame} data-current={current || undefined} data-look={look}>
			<Artwork {...songCover(song)} size={size} />
			{current ? (
				<span className={styles.mark}>
					<PlayingMark playing={active} />
				</span>
			) : null}
			<span className={styles.action}>
				<Icon glyph={active ? PauseGlyph : PlayGlyph} size={16} />
			</span>
		</span>
	);
}
