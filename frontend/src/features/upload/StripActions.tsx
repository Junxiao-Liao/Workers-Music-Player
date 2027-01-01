import { reloadLatest } from '../../app-update';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { Button } from '../../ui';
import { AddToPlaylistGlyph, PlayGlyph } from '../../ui/icon/glyphs';
import { openSongDialog } from '../songs/song-dialogs';
import type { BatchSummary } from './batch-summary';
import { landedSongs, type Upload } from './upload.type';
import { removeFailed, retryFailed } from './uploads';
import styles from './upload-strip.module.css';

export function FinishedActions({ uploads }: { uploads: readonly Upload[] }) {
	const { t } = useTranslation();
	const playTracks = usePlayerStore((state) => state.playTracks);
	return (
		<div className={styles.actions}>
			<Button icon={PlayGlyph} onClick={() => playTracks(landedSongs(uploads))}>
				{t('upload_play_now')}
			</Button>
			<Button icon={AddToPlaylistGlyph} onClick={() => openSongDialog({ kind: 'playlist', songs: landedSongs(uploads) })}>
				{t('playlist_picker_title')}
			</Button>
		</div>
	);
}

export function FailedActions({ summary: { failed, retriable, outdated } }: { summary: BatchSummary }) {
	const { t } = useTranslation();
	return (
		<div className={styles.actions}>
			{outdated ? (
				<Button onClick={() => void reloadLatest()}>
					{t('action_reload')}
				</Button>
			) : null}
			{retriable > 0 ? (
				<Button onClick={retryFailed}>
					{t(retriable > 1 ? 'upload_retry_all' : 'state_retry')}
				</Button>
			) : null}
			<Button onClick={removeFailed}>{t(failed > 1 ? 'upload_remove_failed' : 'upload_remove')}</Button>
		</div>
	);
}
