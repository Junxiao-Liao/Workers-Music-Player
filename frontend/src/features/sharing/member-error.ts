import { isApiError } from '../../api/client';

const messageKeys = {
	user_not_found: 'share_unknown_account',
	validation_failed: 'share_unknown_account',
	already_member: 'share_already_member',
	cannot_remove_last_owner: 'share_owner_needed'
} as const;

type KnownCode = keyof typeof messageKeys;

const isKnown = (code: string): code is KnownCode => code in messageKeys;

export function memberErrorKey(error: unknown): (typeof messageKeys)[KnownCode] | 'share_failed' {
	return isApiError(error) && isKnown(error.code) ? messageKeys[error.code] : 'share_failed';
}
