import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { Button } from '../../ui';
import { AddToPlaylistGlyph, PlayGlyph } from '../../ui/icon/glyphs';
import { openSongDialog } from '../songs/song-dialogs';
import { isAdding, landedSongs, needsApproval, type Upload } from './upload.type';
import { approveUploads } from './uploads';
import styles from './upload.module.css';

export function UploadActions({ uploads }: { uploads: readonly Upload[] }) {
	const { t } = useTranslation();
	const playTracks = usePlayerStore((state) => state.playTracks);
	const undecided = uploads.filter(needsApproval).length;
	const adding = uploads.filter(isAdding).length;
	const songs = landedSongs(uploads);

	if (undecided > 0) {
		return (
			<div className={styles.actions}>
				<Button variant="primary" onClick={approveUploads}>
					{t('upload_review_start', { count: undecided })}
				</Button>
			</div>
		);
	}
	if (adding > 0) {
		return (
			<p role="status" className={styles.remaining}>
				{t('upload_remaining', { count: adding })}
			</p>
		);
	}
	if (songs.length === 0) return null;
	return (
		<div className={styles.actions}>
			<Button variant="primary" icon={PlayGlyph} onClick={() => playTracks(songs)}>
				{t('upload_play_now')}
			</Button>
			<Button icon={AddToPlaylistGlyph} onClick={() => openSongDialog({ kind: 'playlist', songs })}>
				{t('playlist_picker_title')}
			</Button>
		</div>
	);
}
