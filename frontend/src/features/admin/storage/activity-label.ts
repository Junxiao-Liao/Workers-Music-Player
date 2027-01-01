import type { StorageActivity } from '../../../queries/admin-storage';

const kindKeys = {
	upload: 'storage_added',
	delete: 'storage_moved_to_trash',
	restore: 'storage_restored',
	purge: 'storage_deleted_for_good',
	failure: 'storage_upload_failed'
} as const satisfies Record<StorageActivity['kind'], string>;

const purgeKeys: Record<string, string> = {
	trash_expired: 'storage_trash_expired',
	upload_unfinished: 'storage_upload_unfinished'
};

const failureKeys: Record<string, string> = {
	not_enough_space: 'storage_full',
	payload_too_large: 'storage_too_large',
	unsupported_media_type: 'storage_unsupported',
	already_in_library: 'storage_already_added'
};

const isMaintenance = ({ reason }: StorageActivity) => reason?.startsWith('maintenance_') ?? false;

export function activityLabelKeys(entry: StorageActivity): readonly string[] {
	const reason = entry.reason ?? '';
	if (isMaintenance(entry)) return ['storage_failed'];
	if (entry.kind === 'purge') return [purgeKeys[reason] ?? kindKeys.purge];
	if (entry.kind === 'failure') return [kindKeys.failure, failureKeys[reason]].filter((key) => key !== undefined);
	return [kindKeys[entry.kind]];
}

export const activityTitleKey = (entry: StorageActivity): string => (isMaintenance(entry) ? 'storage_cleanup' : 'storage_untitled');
