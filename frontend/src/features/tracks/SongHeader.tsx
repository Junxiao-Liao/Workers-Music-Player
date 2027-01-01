import type { TrackDto } from '../../api/client';
import { songCover } from '../../domain/song-cover';
import { canEdit } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { Artwork, Button, IconButton, Menu, phoneQuery, showToast, useMediaQuery } from '../../ui';
import { AddToPlaylistGlyph, AddToQueueGlyph, DeleteGlyph, EditGlyph, MoreGlyph, PlayGlyph } from '../../ui/icon/glyphs';
import { ArtistLinks } from '../songs/ArtistLinks';
import { openSongDialog } from '../songs/song-dialogs';
import styles from './song-details.module.css';

type SongHeaderProps = {
	song: TrackDto;
	onEdit: () => void;
	onDelete: () => void;
};

const longTitle = 32;

export function SongHeader({ song, onEdit, onDelete }: SongHeaderProps) {
	const { t } = useTranslation();
	const editable = canEdit(useLibraryAccess());
	const phone = useMediaQuery(phoneQuery);
	const playTracks = usePlayerStore((state) => state.playTracks);
	const enqueueTracks = usePlayerStore((state) => state.enqueueTracks);
	const enqueue = () => {
		enqueueTracks([song]);
		showToast(t('queue_added'));
	};
	return (
		<div className={styles.header}>
			<div className={styles.cover}>
				<Artwork {...songCover(song)} alt={song.title} size="fill" />
			</div>
			<div className={styles.headerText}>
				<h1 className={styles.title} data-long={song.title.length > longTitle || undefined}>
					{song.title}
				</h1>
				<div className={styles.artists}>
					<ArtistLinks artists={song.artists} />
				</div>
				{song.album ? <div className={styles.album}>{song.album}</div> : null}
			</div>
			<div className={styles.actions}>
				<Button variant="primary" icon={PlayGlyph} onClick={() => playTracks([song])}>
					{t('player_play')}
				</Button>
				{phone ? (
					<IconButton label={t('queue_add_to_end')} icon={AddToQueueGlyph} onClick={enqueue} />
				) : (
					<Button icon={AddToQueueGlyph} onClick={enqueue}>
						{t('queue_add_to_end')}
					</Button>
				)}
				{editable ? (
					<>
						<IconButton label={t('track_edit')} icon={EditGlyph} onClick={onEdit} />
						<Menu
							trigger={<IconButton label={t('track_actions_more')} icon={MoreGlyph} />}
							groups={[
								[{ label: t('playlist_picker_title'), icon: AddToPlaylistGlyph, onSelect: () => openSongDialog({ kind: 'playlist', songs: [song] }) }],
								[{ label: t('track_delete'), icon: DeleteGlyph, danger: true, onSelect: onDelete }]
							]}
						/>
					</>
				) : null}
			</div>
		</div>
	);
}
