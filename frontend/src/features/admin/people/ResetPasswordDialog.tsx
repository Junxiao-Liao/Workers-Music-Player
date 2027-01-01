import { useState } from 'react';
import { isStrongPassword, temporaryPassword } from '../../../domain/password';
import { useTranslation } from '../../../i18n/useTranslation';
import { useResetPasswordMutation, type AdminPerson } from '../../../queries/admin-people';
import { Button, Dialog, ErrorLine } from '../../../ui';
import { AccountCard } from './AccountCard';
import { personErrorsOf } from './person-errors';
import { TemporaryPasswordField } from './TemporaryPasswordField';

export function ResetPasswordDialog({ person, onClose }: { person: AdminPerson; onClose: () => void }) {
	const { t } = useTranslation();
	const reset = useResetPasswordMutation();
	const [password, setPassword] = useState(temporaryPassword);
	const [checked, setChecked] = useState(false);
	const title = t('admin_reset_password_of', { name: person.username });
	const refused = personErrorsOf(reset.error);
	const passwordError = checked && !isStrongPassword(password) ? 'change_password_error_weak' : refused.password;

	const submit = () => {
		if (!password || reset.isPending) return;
		setChecked(true);
		if (!isStrongPassword(password)) return;
		reset.mutate({ id: person.id, newPassword: password });
	};

	if (reset.isSuccess) {
		return (
			<Dialog open onOpenChange={onClose} title={title} footer={<Button onClick={onClose}>{t('admin_done')}</Button>}>
				<AccountCard username={person.username} password={password} />
			</Dialog>
		);
	}

	return (
		<Dialog
			open
			onOpenChange={onClose}
			title={title}
			onSubmit={submit}
			footer={
				<>
					<Button onClick={onClose}>{t('action_cancel')}</Button>
					<Button type="submit" variant="primary" disabled={!password} pending={reset.isPending}>
						{t('admin_reset')}
					</Button>
				</>
			}
		>
			{refused.other ? <ErrorLine message={t(refused.other)} /> : null}
			<TemporaryPasswordField
				value={password}
				onValueChange={(value) => {
					setPassword(value);
					setChecked(false);
					reset.reset();
				}}
				error={passwordError ? t(passwordError) : null}
			/>
		</Dialog>
	);
}
