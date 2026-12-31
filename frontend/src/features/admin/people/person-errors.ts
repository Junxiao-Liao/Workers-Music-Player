import { isApiError } from '../../../api/client';
import { errorKeyOf } from '../../../domain/error-key';

type PersonErrors = { username: string | null; password: string | null; other: string | null };

const none: PersonErrors = { username: null, password: null, other: null };

export function personErrorsOf(error: unknown): PersonErrors {
	if (!error) return none;
	const code = isApiError(error) ? error.code : null;
	if (code === 'username_conflict') return { ...none, username: errorKeyOf(error) };
	if (code === 'weak_password') return { ...none, password: errorKeyOf(error) };
	return { ...none, other: errorKeyOf(error) };
}
