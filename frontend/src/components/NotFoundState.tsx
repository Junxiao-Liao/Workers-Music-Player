import { isApiError } from '../api/client';
import { ButtonLink, EmptyState } from '../ui';

export const isMissing = ({ error, data }: { error: unknown; data: unknown }): boolean =>
	data === undefined && isApiError(error) && error.status === 404;

export function NotFoundState({ message, to, label }: { message: string; to: string; label: string }) {
	return <EmptyState message={message} action={<ButtonLink to={to}>{label}</ButtonLink>} />;
}
