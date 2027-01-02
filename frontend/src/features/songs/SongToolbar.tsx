import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../../ui';
import { PlayGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { SongSortMenu } from './SongSortMenu';
import type { SongSorting } from './song-sort';
import styles from './songs.module.css';

type SongToolbarProps = {
	count: number;
	counted: boolean;
	sorting: SongSorting;
	showLibrary: boolean;
	onPlay: () => void;
	onShuffle: () => void;
};

export function SongToolbar({ count, counted, sorting, showLibrary, onPlay, onShuffle }: SongToolbarProps) {
	const { t } = useTranslation();
	const empty = count === 0;
	return (
		<div className={styles.toolbar}>
			<Button variant="primary" icon={PlayGlyph} disabled={empty} onClick={onPlay}>
				{t('player_play')}
			</Button>
			<Button icon={ShuffleGlyph} disabled={empty} onClick={onShuffle}>
				{t('player_shuffle')}
			</Button>
			<span role="status" className={styles.count}>
				{counted ? t('songs_count', { count }) : null}
			</span>
			<SongSortMenu sorting={sorting} showLibrary={showLibrary} />
		</div>
	);
}
