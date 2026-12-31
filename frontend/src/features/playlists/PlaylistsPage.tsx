import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QueryState } from '../../components/QueryState';
import { canEdit } from '../../domain/permissions';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { usePlaylistsQuery } from '../../queries/playlists';
import page from '../../styles/page.module.css';
import { Button, EmptyState, SearchField } from '../../ui';
import { AddGlyph } from '../../ui/icon/glyphs';
import { PlaylistFormDialog } from './PlaylistFormDialog';
import { PlaylistRows } from './PlaylistRows';

export function PlaylistsPage() {
	const { t } = useTranslation();
	const [filter, setFilter] = useState('');
	const [creating, setCreating] = useState(false);
	const q = useDebouncedValue(filter.trim());
	const query = usePlaylistsQuery(q);
	const editable = canEdit(useLibraryAccess());
	const playlists = query.data?.items ?? [];
	const none = query.isSuccess && playlists.length === 0 && !q && !filter;
	const createButton = (
		<Button variant={none ? 'primary' : 'secondary'} icon={AddGlyph} onClick={() => setCreating(true)}>
			{t('playlists_create')}
		</Button>
	);

	return (
		<div className={page.page}>
			<div className={page.header}>
				<h1 className={page.title}>{t('playlists_title')}</h1>
				{editable && !none ? createButton : null}
			</div>
			{none ? null : <SearchField label={t('playlists_search_placeholder')} value={filter} onValueChange={setFilter} />}
			<QueryState
				{...query}
				empty={playlists.length === 0}
				emptyState={none ? <EmptyState message={t('playlists_empty_title')} action={editable ? createButton : null} /> : <EmptyState message={t('ui_no_matches')} />}
				onRetry={() => void query.refetch()}
			>
				{() => <PlaylistRows playlists={playlists} />}
			</QueryState>
			<PlaylistFormDialog open={creating} onOpenChange={setCreating} />
		</div>
	);
}
