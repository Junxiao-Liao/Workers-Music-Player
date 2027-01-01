import { useTranslation } from '../../i18n/useTranslation';
import { AddGlyph } from '../../ui/icon/glyphs';
import { Icon } from '../../ui';
import styles from './drop-overlay.module.css';

export function DropOverlay() {
	const { t } = useTranslation();
	return (
		<div className={styles.overlay}>
			<div className={styles.target}>
				<Icon glyph={AddGlyph} size={40} />
				<p className={styles.label}>{t('upload_drop_zone_primary')}</p>
			</div>
		</div>
	);
}
