import { useState } from 'react';
import { HeaderSearch } from '../../components/navigation/HeaderSearch';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { QueryState } from '../../components/QueryState';
import { canEdit } from '../../domain/permissions';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlaylistsQuery } from '../../queries/playlists';
import { Button, IconButton, PageState, phoneQuery, useMediaQuery } from '../../ui';
import { AddGlyph, SearchGlyph } from '../../ui/icon/glyphs';
import { PlaylistFormDialog } from './PlaylistFormDialog';
import { PlaylistTiles } from './PlaylistTiles';
import { PlaylistTilesSkeleton } from './PlaylistTilesSkeleton';
import styles from './playlists-page.module.css';

export function PlaylistsPage() {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const [filter, setFilter] = useState('');
	const [creating, setCreating] = useState(false);
	const q = useDebouncedValue(filter.trim());
	const query = usePlaylistsQuery(q);
	const editable = canEdit(useLibraryAccess());
	const playlists = query.data?.items ?? [];
	const none = query.isSuccess && playlists.length === 0 && !q && !filter;
	const create = () => setCreating(true);

	return (
		<div className={styles.page}>
			<ScreenHeader title={t('playlists_title')}>
				{none ? null : (
					<>
						<HeaderSearch label={t('playlists_search_placeholder')} value={filter} onValueChange={setFilter} />
						{editable && phone ? <IconButton label={t('playlists_create')} icon={AddGlyph} onClick={create} /> : null}
						{editable && !phone ? (
							<Button icon={AddGlyph} onClick={create}>
								{t('playlists_create')}
							</Button>
						) : null}
					</>
				)}
			</ScreenHeader>
			<QueryState
				{...query}
				loading={<PlaylistTilesSkeleton />}
				empty={playlists.length === 0}
				failure="page"
				emptyState={
					<PageState
						mark={none ? 'sleeves' : SearchGlyph}
						message={t(none ? 'playlists_empty_title' : 'ui_no_matches')}
						action={
							none && editable ? (
								<Button variant="primary" icon={AddGlyph} onClick={create}>
									{t('playlists_create')}
								</Button>
							) : none ? null : (
								<Button onClick={() => setFilter('')}>{t('ui_clear')}</Button>
							)
						}
					/>
				}
				onRetry={() => void query.refetch()}
			>
				{() => <PlaylistTiles playlists={playlists} />}
			</QueryState>
			<PlaylistFormDialog open={creating} onOpenChange={setCreating} />
		</div>
	);
}
