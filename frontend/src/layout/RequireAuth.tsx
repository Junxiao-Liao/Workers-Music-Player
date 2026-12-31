import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';
import { isAuthError } from '../api/client';
import { useSessionQuery } from '../queries/session';
import { Button, EmptyState } from '../ui';

export function RequireAuth({ children }: PropsWithChildren) {
	const { t } = useTranslation();
	const location = useLocation();
	const session = useSessionQuery();

	if (isAuthError(session.error)) return <Navigate to="/signin" replace state={{ from: location.pathname + location.search }} />;
	if (session.data) return children;
	if (session.isError) {
		return <EmptyState message={t('state_error')} action={<Button onClick={() => void session.refetch()}>{t('state_retry')}</Button>} />;
	}
	return <div role="status" aria-label={t('state_loading')} />;
}
