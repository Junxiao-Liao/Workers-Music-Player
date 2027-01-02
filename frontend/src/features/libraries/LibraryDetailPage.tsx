import { useParams } from 'react-router';
import { BackButton } from '../../components/navigation/BackButton';
import { HeaderSearch } from '../../components/navigation/HeaderSearch';
import { DetailSkeleton } from '../../components/DetailSkeleton';
import { isMissing, NotFoundState } from '../../components/NotFoundState';
import { QueryState } from '../../components/QueryState';
import { canEditLibrary } from '../../domain/permissions';
import { useSession } from '../../hooks/useSession';
import { useTranslation } from '../../i18n/useTranslation';
import { useLibraryQuery } from '../../queries/libraries';
import { PageState, phoneQuery, SkeletonRows, useMediaQuery } from '../../ui';
import { SongResults } from '../songs/SongResults';
import { SongSortMenu } from '../songs/SongSortMenu';
import { useLibrarySongs } from '../songs/useLibrarySongs';
import { useSongView } from '../songs/useSongView';
import { DropOverlay } from '../upload/DropOverlay';
import { UploadStrip } from '../upload/UploadStrip';
import { useMusicDrop } from '../upload/useMusicDrop';
import { LibraryDetailHeader } from './LibraryDetailHeader';
import styles from './library.module.css';

function LibraryDetail({ libraryId }: { libraryId: string }) {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const editable = canEditLibrary(useSession(), libraryId);
	const library = useLibraryQuery(libraryId);
	const { filter, setFilter, q, sorting } = useSongView();
	const results = useLibrarySongs({ libraryId, q, sort: sorting.sort });
	const dragging = useMusicDrop(editable, libraryId);
	const empty = results.complete && results.songs.length === 0 && !q && !filter;

	if (isMissing(library)) return <NotFoundState message={t('library_not_found')} to="/libraries" label={t('nav_libraries')} />;

	return (
		<div className={styles.page}>
			<div className={styles.bar}>
				<BackButton fallback="/libraries" label={t('nav_libraries')} />
				{empty ? null : (
					<div className={styles.tools}>
						<HeaderSearch label={t('songs_filter')} value={filter} onValueChange={setFilter} />
						<SongSortMenu sorting={sorting} showLibrary={false} />
					</div>
				)}
			</div>
			<QueryState
				{...library}
				loading={
					<>
						<DetailSkeleton artwork={phone ? 120 : 184} />
						<SkeletonRows />
					</>
				}
				failure="page"
				onRetry={() => void library.refetch()}
			>
				{(detail) => (
					<>
						<LibraryDetailHeader library={detail} songs={results.songs} empty={empty} />
						<div className={styles.songs}>
							{editable ? <UploadStrip libraryId={libraryId} /> : null}
							{empty ? (
								<PageState message={t('songs_empty')} />
							) : (
								<SongResults results={results} sorting={sorting} showLibrary={false} titleHeight={0} onClearFilter={() => setFilter('')} />
							)}
						</div>
					</>
				)}
			</QueryState>
			{dragging ? <DropOverlay /> : null}
		</div>
	);
}

export function LibraryDetailPage() {
	const { libraryId = '' } = useParams();
	return <LibraryDetail key={libraryId} libraryId={libraryId} />;
}
