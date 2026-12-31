import type { TrackDto } from '../../api/client';
import { artworkName } from '../../domain/artwork-name';
import { Artwork, Icon, PlayingMark } from '../../ui';
import { PauseGlyph, PlayGlyph } from '../../ui/icon/glyphs';
import styles from './song-artwork.module.css';

type SongArtworkProps = {
	song: TrackDto;
	size: number | 'fill';
	current: boolean;
	playing: boolean;
};

export function SongArtwork({ song, size, current, playing }: SongArtworkProps) {
	const active = current && playing;
	return (
		<span aria-hidden className={styles.frame} data-current={current || undefined} data-fill={size === 'fill' || undefined}>
			<Artwork src={song.coverUrl} name={artworkName(song)} size={size} />
			{current ? (
				<span className={styles.mark}>
					<PlayingMark playing={active} />
				</span>
			) : null}
			<span className={styles.action}>
				<Icon glyph={active ? PauseGlyph : PlayGlyph} size={16} filled />
			</span>
		</span>
	);
}
