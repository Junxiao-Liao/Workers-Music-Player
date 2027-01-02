import { reloadLatest } from '../../app-update';
import { librariesToAddTo } from '../../domain/permissions';
import { useSession } from '../../hooks/useSession';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { Button } from '../../ui';
import { AddToLibraryGlyph, PlayGlyph } from '../../ui/icon/glyphs';
import { openSongDialog } from '../songs/song-dialogs';
import type { BatchSummary } from './batch-summary';
import type { UploadScope } from './upload-store';
import { landedSongs, type Upload } from './upload.type';
import { removeFailed, retryFailed } from './uploads';
import styles from './upload-strip.module.css';

export function FinishedActions({ uploads }: { uploads: readonly Upload[] }) {
	const { t } = useTranslation();
	const playTracks = usePlayerStore((state) => state.playTracks);
	const songs = landedSongs(uploads);
	const canAddElsewhere = librariesToAddTo(useSession(), songs).length > 0;
	return (
		<div className={styles.actions}>
			<Button icon={PlayGlyph} onClick={() => playTracks(songs)}>
				{t('upload_play_now')}
			</Button>
			{canAddElsewhere ? (
				<Button icon={AddToLibraryGlyph} onClick={() => openSongDialog({ kind: 'library', songs })}>
					{t('library_add_songs')}
				</Button>
			) : null}
		</div>
	);
}

export function FailedActions({ summary: { failed, retriable, outdated }, scope }: { summary: BatchSummary; scope: UploadScope }) {
	const { t } = useTranslation();
	return (
		<div className={styles.actions}>
			{outdated ? (
				<Button onClick={() => void reloadLatest()}>
					{t('action_reload')}
				</Button>
			) : null}
			{retriable > 0 ? (
				<Button onClick={() => retryFailed(scope)}>
					{t(retriable > 1 ? 'upload_retry_all' : 'state_retry')}
				</Button>
			) : null}
			<Button onClick={() => removeFailed(scope)}>{t(failed > 1 ? 'upload_remove_failed' : 'upload_remove')}</Button>
		</div>
	);
}
