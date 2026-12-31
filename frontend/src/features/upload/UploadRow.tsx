import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { joinArtists } from '../../domain/artist-names';
import { reloadLatest } from '../../app-update';
import { Artwork, Button, Icon, IconButton } from '../../ui';
import { CloseGlyph, EditGlyph, LyricsGlyph } from '../../ui/icon/glyphs';
import { withVars } from '../../ui/lib/css-vars';
import { useObjectUrl } from '../tracks/useObjectUrl';
import { UploadStatus } from './UploadStatus';
import { isUnusable, type Upload } from './upload.type';
import { removeUpload, retryUpload } from './uploads';
import styles from './upload.module.css';

type UploadRowProps = {
	upload: Upload;
	onEdit: (id: string) => void;
};

function UploadTitle({ upload, title, editable, onEdit }: UploadRowProps & { title: string; editable: boolean }) {
	if (upload.stage.kind === 'landed') {
		return (
			<Link to={`/library/${upload.stage.song.id}`} className={styles.title}>
				{title}
			</Link>
		);
	}
	if (!editable) return <span className={styles.title}>{title}</span>;
	return (
		<button type="button" className={styles.title} onClick={() => onEdit(upload.id)}>
			{title}
		</button>
	);
}

export const UploadRow = memo(function UploadRow({ upload, onEdit }: UploadRowProps) {
	const { t } = useTranslation();
	const { id, cover, stage } = upload;
	const details = isUnusable(upload) ? null : upload.details;
	const coverUrl = useObjectUrl(cover?.image ?? null);
	const landed = stage.kind === 'landed' ? stage.song : null;
	const editable = details !== null && !landed && stage.kind !== 'sending';
	const title = landed?.title ?? details?.title ?? upload.file.name;
	const artists = landed ? landed.artists.map(({ name }) => name) : (details?.artistNames ?? []);
	const album = landed ? landed.album : details?.album;
	const subtitle = [joinArtists(artists) || (details ? t('upload_no_artist') : null), album].filter(Boolean).join(' · ');
	return (
		<li className={styles.upload} data-interactive={editable || landed !== null || undefined} aria-label={title}>
			<Artwork src={landed ? landed.coverUrl : coverUrl} name={album || title} size={44} />
			<div className={styles.names}>
				<UploadTitle upload={upload} title={title} editable={editable} onEdit={onEdit} />
				{subtitle ? (
					<span className={styles.subtitle}>
						{details?.lyrics && !landed ? (
							<span role="img" aria-label={t('lyrics_title')} className={styles.lyricsMark}>
								<Icon glyph={LyricsGlyph} size={12} />
							</span>
						) : null}
						{subtitle}
					</span>
				) : null}
			</div>
			<UploadStatus upload={upload} />
			<div className={styles.controls}>
				{stage.kind === 'failed' && stage.resume ? (
					<Button size="small" onClick={() => retryUpload(id)}>
						{t('state_retry')}
					</Button>
				) : null}
				{stage.kind === 'failed' && stage.outdated ? (
					<Button size="small" onClick={() => void reloadLatest()}>
						{t('action_reload')}
					</Button>
				) : null}
				{editable ? <IconButton size="small" label={t('track_edit')} icon={EditGlyph} onClick={() => onEdit(id)} /> : null}
				{landed ? null : <IconButton size="small" label={t('upload_remove')} icon={CloseGlyph} onClick={() => removeUpload(id)} />}
			</div>
			{stage.kind === 'converting' ? <span aria-hidden className={styles.progress} style={withVars({ '--upload-progress': stage.fraction })} /> : null}
		</li>
	);
});
