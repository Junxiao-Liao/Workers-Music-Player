import { useTranslation } from 'react-i18next';
import { canAdminister } from '../domain/permissions';
import { useLibraryAccess } from '../hooks/useLibraryAccess';
import { Button, ButtonLink, EmptyState } from '../ui';
import { useSignOut } from './useSignOut';

export function NoLibrary() {
	const { t } = useTranslation();
	const access = useLibraryAccess();
	const signOut = useSignOut();
	return (
		<EmptyState
			message={t('library_none')}
			action={
				canAdminister(access) ? (
					<ButtonLink to="/admin">{t('admin_dashboard_title')}</ButtonLink>
				) : (
					<Button pending={signOut.pending} onClick={signOut.start}>
						{t('auth_sign_out')}
					</Button>
				)
			}
		/>
	);
}
