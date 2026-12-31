import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorLine, SkeletonRows } from '../ui';

export type QueryStateProps<T> = {
	isPending: boolean;
	isError: boolean;
	data: T | undefined;
	loading?: ReactNode;
	empty?: boolean;
	emptyState?: ReactNode;
	onRetry?: () => void;
	children: (data: T) => ReactNode;
};

export function QueryState<T>({ isPending, isError, data, loading, empty = false, emptyState, onRetry, children }: QueryStateProps<T>) {
	const { t } = useTranslation();
	if (isPending) return loading ?? <SkeletonRows />;
	if (isError && data === undefined) return <ErrorLine message={t('state_error')} {...(onRetry && { onRetry })} />;
	if (data === undefined) return null;
	if (empty) return emptyState ?? <EmptyState message={t('state_empty')} />;
	return children(data);
}
