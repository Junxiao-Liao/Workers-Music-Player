import { useState } from 'react';
import { isStrongPassword, temporaryPassword } from '../../../domain/password';
import type { LibraryRole } from '../../../domain/permissions';
import { isValidUsername } from '../../../domain/username';
import { useLibraries } from '../../../hooks/useLibraries';
import { useTranslation } from '../../../i18n/useTranslation';
import { searchLibraries, type LibraryChoice } from '../../../queries/admin-libraries';
import { useAddPersonMutation } from '../../../queries/admin-people';
import { Button, Combobox, Dialog, ErrorLine, Select, TextField } from '../../../ui';
import { useAccessOptions } from '../../sharing/useAccessOptions';
import styles from '../admin.module.css';
import { AccountCard } from './AccountCard';
import { personErrorsOf } from './person-errors';
import { TemporaryPasswordField } from './TemporaryPasswordField';

export function AddPersonDialog({ onAdded, onClose }: { onAdded: (username: string) => void; onClose: () => void }) {
	const { t } = useTranslation();
	const add = useAddPersonMutation();
	const access = useAccessOptions();
	const [only, ...others] = useLibraries();
	const [username, setUsername] = useState('');
	const [password, setPassword] = useState(temporaryPassword);
	const [library, setLibrary] = useState<LibraryChoice | null>(only && others.length === 0 ? { id: only.tenantId, name: only.tenantName } : null);
	const [role, setRole] = useState<LibraryRole>('viewer');
	const [checked, setChecked] = useState(false);
	const name = username.trim();
	const refused = personErrorsOf(add.error);
	const usernameError = checked && !isValidUsername(name) ? 'admin_error_username_format' : refused.username;
	const passwordError = checked && !isStrongPassword(password) ? 'change_password_error_weak' : refused.password;

	const edit = (change: () => void) => {
		change();
		setChecked(false);
		add.reset();
	};
	const submit = () => {
		if (!name || !password || add.isPending) return;
		setChecked(true);
		if (!isValidUsername(name) || !isStrongPassword(password)) return;
		add.mutate({ username: name, password, ...(library && { initialMembership: { tenantId: library.id, role } }) }, { onSuccess: () => onAdded(name) });
	};

	if (add.isSuccess) {
		return (
			<Dialog open onOpenChange={onClose} title={t('admin_add_person')} footer={<Button onClick={onClose}>{t('admin_done')}</Button>}>
				<AccountCard username={name} password={password} />
			</Dialog>
		);
	}

	return (
		<Dialog
			open
			onOpenChange={onClose}
			title={t('admin_add_person')}
			onSubmit={submit}
			footer={
				<>
					<Button onClick={onClose}>{t('action_cancel')}</Button>
					<Button type="submit" variant="primary" disabled={!name || !password} pending={add.isPending}>
						{t('share_add')}
					</Button>
				</>
			}
		>
			{refused.other ? <ErrorLine message={t(refused.other)} /> : null}
			<TextField
				label={t('auth_username')}
				value={username}
				onValueChange={(value) => edit(() => setUsername(value))}
				error={usernameError ? t(usernameError) : null}
				autoComplete="off"
				autoCapitalize="none"
				autoCorrect="off"
				spellCheck={false}
			/>
			<TemporaryPasswordField value={password} onValueChange={(value) => edit(() => setPassword(value))} error={passwordError ? t(passwordError) : null} />
			<div className={styles.pair}>
				<Combobox
					label={t('library_label')}
					value={library}
					onValueChange={setLibrary}
					search={searchLibraries}
					itemKey={({ id }) => id}
					itemLabel={(choice) => choice.name}
				/>
				<Select label={t('library_access')} options={access} value={role} onValueChange={setRole} disabled={!library} />
			</div>
		</Dialog>
	);
}
