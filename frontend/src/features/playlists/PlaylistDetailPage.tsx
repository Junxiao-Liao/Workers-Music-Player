import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { BackButton } from '../../components/navigation/BackButton';
import { DetailSkeleton } from '../../components/DetailSkeleton';
import { isMissing, NotFoundState } from '../../components/NotFoundState';
import { QueryState } from '../../components/QueryState';
import { canEdit } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { useDeletePlaylistMutation, usePlaylistQuery, usePlaylistTracksQuery } from '../../queries/playlists';
import page from '../../styles/page.module.css';
import { ConfirmDialog, EmptyState, phoneQuery, showToast, SkeletonRows, useMediaQuery } from '../../ui';
import { AddSongsDialog } from './AddSongsDialog';
import { PlaylistFormDialog } from './PlaylistFormDialog';
import { PlaylistHeader } from './PlaylistHeader';
import { PlaylistSongs } from './PlaylistSongs';

type OpenDialog = 'songs' | 'edit' | 'delete' | null;

export function PlaylistDetailPage() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { playlistId = '' } = useParams();
	const playlist = usePlaylistQuery(playlistId);
	const contents = usePlaylistTracksQuery(playlistId);
	const deletePlaylist = useDeletePlaylistMutation(playlistId);
	const editable = canEdit(useLibraryAccess());
	const phone = useMediaQuery(phoneQuery);
	const [dialog, setDialog] = useState<OpenDialog>(null);
	const entries = useMemo(() => contents.data?.items ?? [], [contents.data]);
	const songs = useMemo(() => entries.map((entry) => entry.track), [entries]);
	const toggles = (name: Exclude<OpenDialog, null>) => ({ open: dialog === name, onOpenChange: (open: boolean) => setDialog(open ? name : null) });
	const confirmDelete = () =>
		deletePlaylist.mutateAsync().then(
			() => navigate('/playlists'),
			() => showToast(t('state_error'), { tone: 'error' })
		);

	return (
		<div className={page.page}>
			{isMissing(playlist) ? null : <BackButton fallback="/playlists" label={t('playlists_title')} />}
			<QueryState
				{...playlist}
				loading={
					<>
						<DetailSkeleton artwork={phone ? 80 : 128} />
						<SkeletonRows />
					</>
				}
				missing={<NotFoundState message={t('playlist_not_found')} to="/playlists" label={t('playlists_title')} />}
				onRetry={() => void playlist.refetch()}
			>
				{(detail) => (
					<>
						<PlaylistHeader
							playlist={detail}
							songs={contents.data ? songs : null}
							editable={editable}
							onAddSongs={() => setDialog('songs')}
							onEdit={() => setDialog('edit')}
							onDelete={() => setDialog('delete')}
						/>
						<QueryState
							{...contents}
							empty={entries.length === 0}
							emptyState={<EmptyState message={t('playlist_detail_empty')} />}
							onRetry={() => void contents.refetch()}
						>
							{() => <PlaylistSongs playlistId={playlistId} entries={entries} editable={editable} />}
						</QueryState>
						<PlaylistFormDialog playlist={detail} {...toggles('edit')} />
						{dialog === 'songs' ? <AddSongsDialog playlist={detail} present={new Set(songs.map((song) => song.id))} onClose={() => setDialog(null)} /> : null}
						<ConfirmDialog
							{...toggles('delete')}
							title={t('playlist_delete_confirm', { name: detail.name })}
							confirmLabel={t('action_delete')}
							pending={deletePlaylist.isPending}
							onConfirm={() => void confirmDelete()}
						/>
					</>
				)}
			</QueryState>
		</div>
	);
}
