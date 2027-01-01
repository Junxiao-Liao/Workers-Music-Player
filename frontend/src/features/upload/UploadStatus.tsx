import { useTranslation } from '../../i18n/useTranslation';
import { Icon, Numeric } from '../../ui';
import { CheckGlyph } from '../../ui/icon/glyphs';
import type { Stage } from './upload.type';
import styles from './upload-row.module.css';

const activeKeys = {
	waiting: 'upload_status_waiting',
	identifying: 'upload_status_waiting',
	identified: 'upload_status_waiting',
	ready: 'upload_status_waiting',
	sending: 'upload_status_sending'
} as const;

export function UploadStatus({ stage }: { stage: Stage }) {
	const { t } = useTranslation();
	switch (stage.kind) {
		case 'converting':
			return (
				<span>
					{t('upload_status_preparing')} <Numeric>{Math.floor(stage.fraction * 100)}%</Numeric>
				</span>
			);
		case 'landed':
			return (
				<span className={styles.landed}>
					<Icon glyph={CheckGlyph} size={14} />
					{t(stage.found ? 'upload_status_present' : 'upload_status_done')}
				</span>
			);
		case 'failed':
			return (
				<span role="alert" className={styles.error}>
					{t(stage.messageKey)}
				</span>
			);
		default:
			return <span>{t(activeKeys[stage.kind])}</span>;
	}
}
