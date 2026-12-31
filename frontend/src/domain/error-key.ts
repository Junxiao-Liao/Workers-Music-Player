import { isApiError } from '../api/client';

const errorKeys: Record<string, string> = {
	cannot_remove_last_owner: 'share_owner_needed',
	cannot_self_delete: 'admin_error_self',
	cannot_self_downgrade: 'admin_error_self',
	payload_too_large: 'upload_error_too_large',
	tenant_name_conflict: 'admin_error_library_name',
	unsupported_media_type: 'upload_error_unsupported',
	username_conflict: 'admin_error_username',
	weak_password: 'change_password_error_weak'
};

export const errorKeyOf = (error: unknown): string => (isApiError(error) ? errorKeys[error.code] : undefined) ?? 'state_error';
