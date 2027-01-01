import { Meter } from '@base-ui/react/meter';
import { formatUsage } from '../../../domain/byte-size';
import { useTranslation } from '../../../i18n/useTranslation';
import type { StorageSummary } from '../../../queries/admin-storage';
import styles from './storage.module.css';

const nearlyFull = 0.9;

export function UsageMeter({ summary: { usedBytes, limitBytes, songCount } }: { summary: StorageSummary }) {
	const { t } = useTranslation();
	const text = t('storage_used', formatUsage(usedBytes, limitBytes));
	return (
		<Meter.Root
			className={styles.meter}
			value={Math.min(usedBytes, limitBytes)}
			max={limitBytes}
			aria-label={t('admin_storage')}
			getAriaValueText={() => text}
			data-full={usedBytes >= limitBytes * nearlyFull || undefined}
		>
			<span className={styles.used}>{text}</span>
			<span className={styles.songs}>{t('songs_count', { count: songCount })}</span>
			<Meter.Track className={styles.track}>
				<Meter.Indicator className={styles.fill} />
			</Meter.Track>
		</Meter.Root>
	);
}
