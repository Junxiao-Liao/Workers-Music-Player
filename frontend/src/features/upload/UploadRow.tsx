import { memo } from 'react';
import { Link } from 'react-router';
import { joinArtists } from '../../domain/artist-names';
import { useTranslation } from '../../i18n/useTranslation';
import { Icon, IconButton } from '../../ui';
import { ChevronRightGlyph, CloseGlyph, LyricsGlyph, RestoreGlyph } from '../../ui/icon/glyphs';
import { labelOf } from './upload-label';
import { isRetriable, type Upload } from './upload.type';
import { retryUpload } from './uploads';
import { UploadArtwork } from './UploadArtwork';
import { UploadStatus } from './UploadStatus';
import styles from './upload-row.module.css';

type UploadRowProps = {
	upload: Upload;
	onRemove: (id: string) => void;
};

export const UploadRow = memo(function UploadRow({ upload, onRemove }: UploadRowProps) {
	const { t } = useTranslation();
	const { id, stage, details } = upload;
	const { title, artistNames } = labelOf(upload);
	const landed = stage.kind === 'landed' ? stage.song : null;
	const artists = stage.kind === 'failed' ? '' : joinArtists(artistNames);
	return (
		<li className={styles.upload} data-linked={landed !== null || undefined} aria-label={title}>
			<UploadArtwork upload={upload} />
			<div className={styles.names}>
				{landed ? (
					<Link to={`/library/${landed.id}`} className={styles.title}>
						{title}
					</Link>
				) : (
					<span className={styles.title}>{title}</span>
				)}
				<span className={styles.detail}>
					<UploadStatus stage={stage} />
					{details?.lyrics && !landed ? (
						<span role="img" aria-label={t('lyrics_title')} className={styles.lyricsMark}>
							<Icon glyph={LyricsGlyph} size={12} />
						</span>
					) : null}
					{artists ? <span className={styles.artists}>{artists}</span> : null}
				</span>
			</div>
			<div className={styles.controls}>
				{isRetriable(upload) ? <IconButton size="small" label={t('state_retry')} icon={RestoreGlyph} onClick={() => retryUpload(id)} /> : null}
				{landed ? (
					<Icon glyph={ChevronRightGlyph} size={16} className={styles.chevron} />
				) : (
					<IconButton size="small" label={t('upload_remove')} icon={CloseGlyph} onClick={() => onRemove(id)} />
				)}
			</div>
		</li>
	);
});
