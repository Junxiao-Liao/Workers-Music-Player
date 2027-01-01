import { useState } from 'react';
import { errorKeyOf } from '../../../domain/error-key';
import { roleLabel } from '../../../domain/role-label';
import { useTranslation } from '../../../i18n/useTranslation';
import { useChangePersonMutation, useRemovePersonMutation, type AdminPerson, type PersonChange } from '../../../queries/admin-people';
import { Avatar, ConfirmDialog, IconButton, Menu, showToast, useUndoToast, type MenuEntry } from '../../../ui';
import { MoreGlyph } from '../../../ui/icon/glyphs';
import { RecordRow } from '../RecordRow';
import { ChangeUsernameDialog } from './ChangeUsernameDialog';
import { PersonLibrariesDialog } from './PersonLibrariesDialog';
import { ResetPasswordDialog } from './ResetPasswordDialog';

type Task = 'libraries' | 'username' | 'password';
type Standing = Pick<PersonChange, 'isAdmin' | 'isActive'>;

export function PersonRow({ person, own }: { person: AdminPerson; own: boolean }) {
	const { t } = useTranslation();
	const undoable = useUndoToast();
	const change = useChangePersonMutation();
	const remove = useRemovePersonMutation();
	const [task, setTask] = useState<Task | null>(null);
	const [confirming, setConfirming] = useState(false);
	const { id, username, isAdmin, isActive } = person;
	const close = () => setTask(null);
	const reportError = (error: unknown) => showToast(t(errorKeyOf(error)), { tone: 'error' });

	const setStanding = (next: Standing, previous: Standing, message: string) =>
		change.mutateAsync({ id, ...next }).then(
			() => undoable(message, () => change.mutate({ id, ...previous }, { onError: reportError })),
			reportError
		);
	const standings: readonly MenuEntry[] = own
		? []
		: [
				{
					label: t(isAdmin ? 'admin_revoke_admin' : 'admin_make_admin'),
					onSelect: () => void setStanding({ isAdmin: !isAdmin }, { isAdmin }, t(isAdmin ? 'admin_admin_revoked' : 'admin_admin_made', { name: username }))
				},
				{
					label: t(isActive ? 'admin_deactivate' : 'admin_activate'),
					onSelect: () => void setStanding({ isActive: !isActive }, { isActive }, t(isActive ? 'admin_deactivated' : 'admin_activated', { name: username }))
				}
			];
	const { onlyLibrary, workspaceCount } = person;
	const libraries = onlyLibrary ? `${onlyLibrary.name} · ${roleLabel(t, onlyLibrary.role)}` : t('admin_libraries_count', { count: workspaceCount });
	const confirmRemoval = () =>
		remove.mutate(id, {
			onSuccess: () => setConfirming(false),
			onError: (error) => {
				setConfirming(false);
				reportError(error);
			}
		});

	return (
		<>
			<RecordRow
				start={<Avatar name={username} size={36} />}
				title={username}
				tags={[isAdmin ? t('admin_role_admin') : '', isActive ? '' : t('admin_inactive')].filter(Boolean)}
				facts={[libraries]}
				endOnHover
				onSelect={() => setTask('libraries')}
				end={
					<Menu
						trigger={<IconButton label={t('admin_actions_for', { name: username })} icon={MoreGlyph} />}
						groups={[
							[
								{ label: t('admin_tenants'), onSelect: () => setTask('libraries') },
								{ label: t('admin_change_username'), onSelect: () => setTask('username') },
								...(own ? [{ label: t('settings_change_password'), to: '/settings/change-password' }] : [{ label: t('admin_reset_password'), onSelect: () => setTask('password') }])
							],
							standings,
							own ? [] : [{ label: t('share_remove'), danger: true, onSelect: () => setConfirming(true) }]
						]}
					/>
				}
			/>
			{task === 'libraries' ? <PersonLibrariesDialog person={person} own={own} onClose={close} /> : null}
			{task === 'username' ? <ChangeUsernameDialog person={person} onClose={close} /> : null}
			{task === 'password' ? <ResetPasswordDialog person={person} onClose={close} /> : null}
			<ConfirmDialog
				open={confirming}
				onOpenChange={setConfirming}
				title={t('admin_remove_person_confirm', { name: username })}
				confirmLabel={t('share_remove')}
				pending={remove.isPending}
				onConfirm={confirmRemoval}
			/>
		</>
	);
}
