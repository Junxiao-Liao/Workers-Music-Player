import type { PropsWithChildren } from 'react';
import { Navigate, useLocation } from 'react-router';
import { isAuthError } from '../api/client';
import { useTranslation } from '../i18n/useTranslation';
import { useSessionQuery } from '../queries/session';
import { PageError } from '../ui';

export function RequireAuth({ children }: PropsWithChildren) {
	const { t } = useTranslation();
	const location = useLocation();
	const session = useSessionQuery();

	if (isAuthError(session.error)) return <Navigate to="/signin" replace state={{ from: location.pathname + location.search }} />;
	if (session.data) return children;
	if (session.isError) {
		return (
			<main>
				<PageError message={t('state_error')} onRetry={() => void session.refetch()} />
			</main>
		);
	}
	return <div role="status" aria-label={t('state_loading')} />;
}
