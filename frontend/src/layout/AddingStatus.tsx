import { Link, useLocation } from 'react-router';
import { uploadsHere, useUploadStore } from '../features/upload/upload-store';
import { isAdding } from '../features/upload/upload.type';
import { useTranslation } from '../i18n/useTranslation';
import { Icon } from '../ui';
import { UploadGlyph } from '../ui/icon/glyphs';
import styles from './shell.module.css';

export function AddingStatus({ compact = false }: { compact?: boolean }) {
	const { t } = useTranslation();
	const count = useUploadStore((state) => uploadsHere(state).filter(isAdding).length);
	const { pathname } = useLocation();
	if (count === 0 || pathname === '/upload') return null;
	const label = t('upload_remaining', { count });
	return (
		<Link to="/upload" className={styles.adding} aria-label={label}>
			<Icon glyph={UploadGlyph} size={20} />
			<span>{compact ? count : label}</span>
		</Link>
	);
}
