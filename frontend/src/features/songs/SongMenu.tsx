import type { TrackDto } from '../../api/client';
import { canEdit } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { IconButton, Menu, showToast, type MenuEntry } from '../../ui';
import { AddToPlaylistGlyph, AddToQueueGlyph, ArtistGlyph, DeleteGlyph, DetailsGlyph, MoreGlyph, PlayNextGlyph } from '../../ui/icon/glyphs';
import styles from './songs.module.css';
import { openSongDialog } from './song-dialogs';
import { useDeleteSong } from './useDeleteSong';

export function SongMenu({ song, extra = [] }: { song: TrackDto; extra?: readonly MenuEntry[] }) {
	const { t } = useTranslation();
	const editable = canEdit(useLibraryAccess());
	const remove = useDeleteSong();
	const enqueue = usePlayerStore((state) => state.enqueueTracks);
	const enqueueAnd = (position: 'next' | 'end', message: string) => () => {
		enqueue([song], position);
		showToast(message);
	};
	return (
		<span className={styles.menu}>
			<Menu
				trigger={<IconButton size="small" label={t('track_actions_more')} icon={MoreGlyph} />}
				groups={[
					[
						{ label: t('queue_add_play_next'), icon: PlayNextGlyph, onSelect: enqueueAnd('next', t('queue_added_next')) },
						{ label: t('queue_add_to_end'), icon: AddToQueueGlyph, onSelect: enqueueAnd('end', t('queue_added')) },
						...(editable
							? [{ label: t('playlist_picker_title'), icon: AddToPlaylistGlyph, onSelect: () => openSongDialog({ kind: 'playlist', songs: [song] }) }]
							: []),
						...extra
					],
					[
						...song.artists.map((artist) => ({ label: t('song_open_artist', { name: artist.name }), icon: ArtistGlyph, to: `/artists/${artist.id}` })),
						{ label: t('track_details'), icon: DetailsGlyph, to: `/library/${song.id}` }
					],
					editable ? [{ label: t('track_delete'), icon: DeleteGlyph, danger: true, onSelect: () => remove(song) }] : []
				]}
			/>
		</span>
	);
}
