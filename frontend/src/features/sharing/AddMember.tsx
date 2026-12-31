import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LibraryRole } from '../../domain/permissions';
import { useMemberMutation } from '../../queries/members';
import { Button, Select, TextField } from '../../ui';
import { memberErrorKey } from './member-error';
import styles from './sharing.module.css';
import { useAccessOptions } from './useAccessOptions';

const startingRole: LibraryRole = 'viewer';

export function AddMember({ libraryId }: { libraryId: string }) {
	const { t } = useTranslation();
	const options = useAccessOptions();
	const add = useMemberMutation(libraryId);
	const [username, setUsername] = useState('');
	const [role, setRole] = useState<LibraryRole>(startingRole);
	const name = username.trim();

	const submit = () => {
		if (!name || add.isPending) return;
		add.mutate(
			{ kind: 'add', username: name, role },
			{
				onSuccess: () => {
					setUsername('');
					setRole(startingRole);
				}
			}
		);
	};

	return (
		<form
			noValidate
			className={styles.add}
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<TextField
				label={t('auth_username')}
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
			<Select label={t('library_access')} options={options} value={role} onValueChange={setRole} />
			<Button type="submit" variant="primary" disabled={!name} pending={add.isPending}>
				{t('share_add')}
			</Button>
		</form>
	);
}
