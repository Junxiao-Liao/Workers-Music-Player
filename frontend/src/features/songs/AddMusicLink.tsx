import { useTranslation } from 'react-i18next';
import { canEdit } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { ButtonLink } from '../../ui';
import { AddGlyph } from '../../ui/icon/glyphs';

export function AddMusicLink({ primary = false }: { primary?: boolean }) {
	const { t } = useTranslation();
	if (!canEdit(useLibraryAccess())) return null;
	return (
		<ButtonLink to="/upload" variant={primary ? 'primary' : 'secondary'} icon={AddGlyph}>
			{t('action_add_music')}
		</ButtonLink>
	);
}
