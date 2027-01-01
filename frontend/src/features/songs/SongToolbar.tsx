import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../../ui';
import { PlayGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { SortMenu } from './SortMenu';
import type { SongSorting } from './SongTable';
import styles from './songs.module.css';

type SongToolbarProps = {
	count: number;
	counted: boolean;
	sorting: SongSorting;
	onPlay: () => void;
	onShuffle: () => void;
};

export function SongToolbar({ count, counted, sorting, onPlay, onShuffle }: SongToolbarProps) {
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
			<div className={styles.sort}>
				<SortMenu sorting={sorting} />
			</div>
		</div>
	);
}
