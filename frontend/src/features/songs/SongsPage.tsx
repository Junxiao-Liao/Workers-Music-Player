import { HeaderSearch } from '../../components/navigation/HeaderSearch';
import { useLibraries } from '../../hooks/useLibraries';
import { useTranslation } from '../../i18n/useTranslation';
import { PageState } from '../../ui';
import { AddMusicButton } from '../upload/AddMusicButton';
import { HeaderTools } from './HeaderTools';
import { SongResults } from './SongResults';
import { SongToolbar } from './SongToolbar';
import { useLibrarySongs } from './useLibrarySongs';
import { usePlayAll } from './useSongPlayback';
import { useSongView } from './useSongView';
import styles from './songs.module.css';

const titleHeight = 60;

export function SongsPage() {
	const { t } = useTranslation();
	const { filter, setFilter, q, sorting } = useSongView();
	const results = useLibrarySongs({ q, sort: sorting.sort });
	const { songs, firstLoad, complete } = results;
	const { play, shuffle } = usePlayAll(songs);
	const showLibrary = useLibraries().length > 1;
	const empty = songs.length === 0;

	if (empty && complete && !q && !filter) return <PageState message={t('songs_empty')} action={<AddMusicButton look="primary" />} />;

	return (
		<div className={styles.songs}>
			<HeaderTools>
				<HeaderSearch label={t('songs_filter')} value={filter} onValueChange={setFilter} />
				<AddMusicButton look="tool" />
			</HeaderTools>
			{empty && !firstLoad ? null : (
				<SongToolbar count={songs.length} counted={complete} sorting={sorting} showLibrary={showLibrary} onPlay={play} onShuffle={shuffle} />
			)}
			<SongResults results={results} sorting={sorting} showLibrary={showLibrary} titleHeight={titleHeight} onClearFilter={() => setFilter('')} />
		</div>
	);
}
