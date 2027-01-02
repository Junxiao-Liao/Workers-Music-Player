import type { TrackDto } from '../../api/client';
import { canEditLibrary, librariesToAddTo } from '../../domain/permissions';
import { useSession } from '../../hooks/useSession';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { IconButton, Menu, showToast, type MenuEntry } from '../../ui';
import { AddToLibraryGlyph, AddToQueueGlyph, ArtistGlyph, DeleteGlyph, DetailsGlyph, MoreGlyph, PlayNextGlyph } from '../../ui/icon/glyphs';
import styles from './songs.module.css';
import { openSongDialog } from './song-dialogs';
import { useDeleteSong } from './useDeleteSong';

export function SongMenu({ song, extra = [] }: { song: TrackDto; extra?: readonly MenuEntry[] }) {
	const { t } = useTranslation();
	const session = useSession();
	const editable = canEditLibrary(session, song.tenantId);
	const canAddElsewhere = librariesToAddTo(session, [song]).length > 0;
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
						...(canAddElsewhere
							? [{ label: t('library_add_songs'), icon: AddToLibraryGlyph, onSelect: () => openSongDialog({ kind: 'library', songs: [song] }) }]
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
