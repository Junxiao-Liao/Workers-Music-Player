import { useTranslation } from 'react-i18next';
import type { TrackDto } from '../../api/client';
import { formatDuration } from '../../components/player/format';
import { artworkName } from '../../domain/artwork-name';
import { canEdit } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { usePlayerStore } from '../../stores/player/player-store';
import page from '../../styles/page.module.css';
import { Artwork, Button, IconButton, Menu, Numeric, phoneQuery, showToast, useMediaQuery } from '../../ui';
import { AddToPlaylistGlyph, AddToQueueGlyph, DeleteGlyph, EditGlyph, MoreGlyph, PlayGlyph } from '../../ui/icon/glyphs';
import { ArtistLinks } from '../songs/ArtistLinks';
import { openSongDialog } from '../songs/song-dialogs';
import styles from './song-details.module.css';

type SongHeaderProps = {
	song: TrackDto;
	onEdit: () => void;
	onDelete: () => void;
};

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
			<Artwork src={song.coverUrl} name={artworkName(song)} alt={song.title} size={phone ? 112 : 176} />
			<div className={styles.headerText}>
				<h1 className={page.title}>{song.title}</h1>
				<div className={styles.artists}>
					<ArtistLinks artists={song.artists} />
				</div>
				<div className={styles.album}>
					{song.album ? <span>{song.album}</span> : null}
					<Numeric>{formatDuration(song.durationMs)}</Numeric>
				</div>
			</div>
			<div className={styles.actions}>
				<Button variant="primary" icon={PlayGlyph} iconFilled onClick={() => playTracks([song])}>
					{t('player_play')}
				</Button>
				<Button icon={AddToQueueGlyph} onClick={enqueue}>
					{t('queue_add_to_end')}
				</Button>
				{editable ? (
					<>
						<Button icon={EditGlyph} onClick={onEdit}>
							{t('track_edit')}
						</Button>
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
