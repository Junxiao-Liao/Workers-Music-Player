import { useState } from 'react';
import type { LibraryRole } from '../../domain/permissions';
import { useTranslation } from '../../i18n/useTranslation';
import { useMemberMutation } from '../../queries/members';
import { TextField } from '../../ui';
import { AccessForm } from './AccessForm';
import { memberErrorKey } from './member-error';

const startingRole: LibraryRole = 'viewer';

export function AddMember({ libraryId }: { libraryId: string }) {
	const { t } = useTranslation();
	const add = useMemberMutation(libraryId);
	const [username, setUsername] = useState('');
	const [role, setRole] = useState<LibraryRole>(startingRole);
	const name = username.trim();

	const submit = () =>
		add.mutate(
			{ kind: 'add', username: name, role },
			{
				onSuccess: () => {
					setUsername('');
					setRole(startingRole);
				}
			}
		);

	return (
		<AccessForm role={role} onRoleChange={setRole} ready={name !== ''} pending={add.isPending} onAdd={submit}>
			<TextField
				label={t('auth_username')}
				hideLabel
				placeholder={t('auth_username')}
				value={username}
				onValueChange={(value) => {
					setUsername(value);
					add.reset();
				}}
				error={add.isError ? t(memberErrorKey(add.error)) : null}
				autoComplete="off"
				autoCapitalize="none"
				autoCorrect="off"
				spellCheck={false}
			/>
		</AccessForm>
	);
}
