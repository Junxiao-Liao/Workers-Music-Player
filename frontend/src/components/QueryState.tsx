import type { ReactNode } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import { isMissing } from './NotFoundState';
import { EmptyState, ErrorLine, PageError, SkeletonRows } from '../ui';

export type QueryStateProps<T> = {
	isPending: boolean;
	isError: boolean;
	error?: unknown;
	data: T | undefined;
	loading?: ReactNode;
	missing?: ReactNode;
	failure?: 'page' | 'section';
	empty?: boolean;
	emptyState?: ReactNode;
	onRetry?: () => void;
	children: (data: T) => ReactNode;
};

export function QueryState<T>({ isPending, isError, error, data, loading, missing, empty = false, emptyState, failure = 'section', onRetry, children }: QueryStateProps<T>) {
	const { t } = useTranslation();
	if (isPending) return loading ?? <SkeletonRows />;
	if (missing && isMissing({ error, data })) return missing;
	if (isError && data === undefined) {
		const Failure = failure === 'page' ? PageError : ErrorLine;
		return <Failure message={t('state_error')} {...(onRetry && { onRetry })} />;
	}
	if (data === undefined) return null;
	if (empty) return emptyState ?? <EmptyState message={t('state_empty')} />;
	return children(data);
}
