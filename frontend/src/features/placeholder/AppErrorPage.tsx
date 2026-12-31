import { useTranslation } from 'react-i18next';
import { ButtonLink, EmptyState } from '../../ui';

function Notice({ message, reload = false }: { message: string; reload?: boolean }) {
	const { t } = useTranslation();
	return (
		<EmptyState
			message={message}
			action={
				<ButtonLink to="/" reloadDocument={reload}>
					{t('nav_home')}
				</ButtonLink>
			}
		/>
	);
}

export function AppErrorPage() {
	const { t } = useTranslation();
	return <Notice message={t('state_error')} reload />;
}

export function NotFoundPage() {
	const { t } = useTranslation();
	return <Notice message={t('not_found_title')} />;
}
