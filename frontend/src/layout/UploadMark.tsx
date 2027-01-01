import { failedCount, underwayCount, useUploadStore } from '../features/upload/upload-store';
import { useTranslation } from '../i18n/useTranslation';
import styles from './upload-mark.module.css';

export function UploadMark() {
	const { t } = useTranslation();
	const underway = useUploadStore(underwayCount);
	const failed = useUploadStore(failedCount);
	if (underway + failed === 0) return null;
	const label = failed > 0 ? t('upload_not_added', { count: failed }) : t('upload_remaining', { count: underway });
	return <span role="img" aria-label={label} className={styles.mark} data-failed={failed > 0 || undefined} />;
}
