import { canEdit } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { useTranslation } from '../../i18n/useTranslation';
import { ButtonLink } from '../../ui';
import { AddGlyph } from '../../ui/icon/glyphs';
import styles from './add-music-link.module.css';

export function AddMusicLink({ primary = false }: { primary?: boolean }) {
	const { t } = useTranslation();
	if (!canEdit(useLibraryAccess())) return null;
	return (
		<span className={primary ? undefined : styles.compact}>
			<ButtonLink to="/upload" variant={primary ? 'primary' : 'secondary'} icon={AddGlyph}>
				<span className={styles.label}>{t('action_add_music')}</span>
			</ButtonLink>
		</span>
	);
}
