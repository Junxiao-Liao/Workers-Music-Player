import { useTranslation } from '../../i18n/useTranslation';
import { Icon, Numeric } from '../../ui';
import { CheckGlyph } from '../../ui/icon/glyphs';
import { withVars } from '../../ui/lib/css-vars';
import type { Upload } from './upload.type';
import styles from './upload.module.css';

export function UploadStatus({ upload: { stage, approved } }: { upload: Upload }) {
	const { t } = useTranslation();
	switch (stage.kind) {
		case 'waiting':
		case 'identifying':
		case 'identified':
			return <span className={styles.status}>{t('upload_status_waiting')}</span>;
		case 'converting':
			return (
				<span className={styles.status} data-progress>
					<span>
						{t('upload_status_preparing')} <Numeric>{Math.floor(stage.fraction * 100)}%</Numeric>
					</span>
					<span aria-hidden className={styles.progress} style={withVars({ '--upload-progress': stage.fraction })} />
				</span>
			);
		case 'ready':
			return <span className={styles.status}>{t(approved ? 'upload_status_waiting' : 'upload_status_ready')}</span>;
		case 'sending':
			return <span className={styles.status}>{t('upload_status_sending')}</span>;
		case 'landed':
			return (
				<span className={styles.status}>
					<Icon glyph={CheckGlyph} size={16} />
					{t(stage.found ? 'upload_status_present' : 'upload_status_done')}
				</span>
			);
		case 'failed':
			return (
				<span role="alert" className={styles.error}>
					{t(stage.messageKey)}
				</span>
			);
	}
}
