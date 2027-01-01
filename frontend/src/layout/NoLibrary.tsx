import { canAdminister } from '../domain/permissions';
import { useLibraryAccess } from '../hooks/useLibraryAccess';
import { useTranslation } from '../i18n/useTranslation';
import { Button, ButtonLink, PageState } from '../ui';
import { useSignOut } from './useSignOut';

export function NoLibrary() {
	const { t } = useTranslation();
	const access = useLibraryAccess();
	const signOut = useSignOut();
	return (
		<PageState
			level={1}
			message={t('library_none')}
			action={
				canAdminister(access) ? (
					<ButtonLink to="/admin" variant="primary">
						{t('admin_dashboard_title')}
					</ButtonLink>
				) : (
					<Button variant="primary" pending={signOut.pending} onClick={signOut.start}>
						{t('auth_sign_out')}
					</Button>
				)
			}
		/>
	);
}
