import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useScreenWake } from '../../components/player/useScreenWake';
import { canEdit } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { useTranslation } from '../../i18n/useTranslation';
import page from '../../styles/page.module.css';
import { cx } from '../../ui/lib/cx';
import { PageState, FileButton, showToast } from '../../ui';
import { UploadGlyph } from '../../ui/icon/glyphs';
import { reloadLatestOnce } from '../../app-update';
import { isConverterMissing } from '../../audio-conversion/worker-asset';
import type { Drop } from './dropped-files';
import { acceptedFiles, sortFiles } from './file-intake';
import { UploadActions } from './UploadActions';
import { UploadEditor } from './UploadEditor';
import { UploadRow } from './UploadRow';
import { editUploadWithId, uploadsHere, useUploadStore } from './upload-store';
import { isAdding } from './upload.type';
import { addSongs, attachLyrics, openUploadPage } from './uploads';
import { useFileDrop } from './useFileDrop';
import styles from './upload.module.css';

function useIntake() {
	const { t } = useTranslation();
	return async ({ files, fromFolder }: Drop) => {
		const intake = await sortFiles(files, uploadsHere(useUploadStore.getState()));
		addSongs(intake.songs);
		intake.lyricsForExisting.forEach(({ id, lyrics }) => attachLyrics(id, lyrics));
		const [name] = intake.unmatchedLyrics;
		if (name) showToast(t('upload_lyrics_unmatched', { name }), { tone: 'error' });
		else if (intake.songs.length === 0 && intake.unsupported > 0) showToast(t('upload_error_unsupported'), { tone: 'error' });
		else if (intake.unsupported > 0 && !fromFolder) showToast(t('upload_skipped', { count: intake.unsupported }), { tone: 'error' });
	};
}

async function refreshOutdatedApp() {
	const missing = await isConverterMissing();
	if (missing && useUploadStore.getState().uploads.length === 0) await reloadLatestOnce();
}

export function UploadPage() {
	const { t } = useTranslation();
	const editable = canEdit(useLibraryAccess());
	const uploads = useUploadStore(useShallow(uploadsHere));
	const editedId = useUploadStore((state) => state.editedId);
	const take = useIntake();
	const dragging = useFileDrop(editable, (drop) => void take(drop));
	const empty = uploads.length === 0;
	const choose = (
		<FileButton
			multiple
			variant={empty ? 'primary' : 'secondary'}
			accept={acceptedFiles}
			label={t('upload_choose_files')}
			onFiles={(files) => void take({ files, fromFolder: false })}
		/>
	);

	useEffect(openUploadPage, []);
	useEffect(() => void refreshOutdatedApp(), []);
	useScreenWake(uploads.some(isAdding));

	return (
		<div className={page.page}>
			<div className={page.header}>
				<h1 className={page.title}>{t('action_add_music')}</h1>
				{editable && !empty ? choose : null}
			</div>
			{editable ? null : <PageState mark={UploadGlyph} message={t('upload_viewer_blocked')} />}
			{editable && empty ? (
				<div className={cx(styles.dropZone, dragging && styles.dragging)}>
					<UploadGlyph aria-hidden size={40} strokeWidth={1.5} />
					<p className={styles.dropLabel}>{t('upload_drop_zone_primary')}</p>
					{choose}
				</div>
			) : null}
			{editable && !empty ? (
				<div className={cx(styles.batch, dragging && styles.dragging)}>
					<UploadActions uploads={uploads} />
					<ul aria-label={t('songs_title')} className={styles.uploads}>
						{uploads.map((upload) => (
							<UploadRow key={upload.id} upload={upload} onEdit={editUploadWithId} />
						))}
					</ul>
				</div>
			) : null}
			{editedId ? <UploadEditor key={editedId} id={editedId} onClose={() => editUploadWithId(null)} /> : null}
		</div>
	);
}
