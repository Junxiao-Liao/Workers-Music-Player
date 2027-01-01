import { useState, type ReactNode } from 'react';
import { isApiError, type TrackDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { useAddSongsToPlaylistMutation, type PlaylistTarget } from '../../queries/playlist-songs';
import { usePlaylistsQuery } from '../../queries/playlists';
import { Button, Dialog, ErrorLine, Icon, List, ListRow, showToast, SkeletonRows, TextField } from '../../ui';
import { AddGlyph } from '../../ui/icon/glyphs';
import { PlaylistCover } from '../playlists/cover/PlaylistCover';
import styles from './add-to-playlist.module.css';

type AddToPlaylistDialogProps = {
	songs: readonly TrackDto[];
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

function RowCover({ children }: { children: ReactNode }) {
	return <span className={styles.cover}>{children}</span>;
}

function NewPlaylistMark() {
	return (
		<span className={styles.mark}>
			<Icon glyph={AddGlyph} />
		</span>
	);
}

export function AddToPlaylistDialog({ songs, open, onOpenChange }: AddToPlaylistDialogProps) {
	const { t } = useTranslation();
	const [name, setName] = useState('');
	const [naming, setNaming] = useState(false);
	const playlists = usePlaylistsQuery('');
	const add = useAddSongsToPlaylistMutation();
	const nameTaken = isApiError(add.error) && add.error.code === 'playlist_name_conflict';

	const addTo = (target: PlaylistTarget) => {
		if (add.isPending) return;
		add.mutate(
			{ target, songIds: songs.map((song) => song.id) },
			{
				onSuccess: (playlist) => {
					setName('');
					setNaming(false);
					onOpenChange(false);
					showToast(t(playlist.added > 0 ? 'playlist_songs_added' : 'playlist_song_present', { name: playlist.name }));
				}
			}
		);
	};
	const create = () => {
		if (name.trim()) addTo({ newName: name.trim() });
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange} title={t('playlist_picker_title')} onSubmit={create}>
			{add.isError && !nameTaken ? <ErrorLine message={t('state_error')} /> : null}
			{playlists.isPending ? <SkeletonRows count={3} /> : null}
			{playlists.isError ? <ErrorLine message={t('playlists_error')} onRetry={() => void playlists.refetch()} /> : null}
			<List label={t('playlists_title')}>
				{playlists.data?.items.map((playlist) => (
					<ListRow
						key={playlist.id}
						start={<RowCover><PlaylistCover playlist={playlist} /></RowCover>}
						title={playlist.name}
						subtitle={t('songs_count', { count: playlist.trackCount })}
						onSelect={() => addTo({ id: playlist.id, name: playlist.name })}
					/>
				))}
				{naming ? null : <ListRow start={<NewPlaylistMark />} title={t('playlist_create_title')} onSelect={() => setNaming(true)} />}
			</List>
			{naming ? (
				<div className={styles.create}>
					<TextField
						label={t('playlist_field_name')}
						autoFocus
						value={name}
						onValueChange={(value) => {
							setName(value);
							add.reset();
						}}
						error={nameTaken ? t('playlist_name_conflict') : null}
						autoComplete="off"
					/>
					<Button type="submit" variant="primary" disabled={!name.trim()} pending={add.isPending}>
						{t('playlist_create_save')}
					</Button>
				</div>
			) : null}
		</Dialog>
	);
}
