import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { isApiError } from '../../api/client';
import { BackButton } from '../../components/navigation/BackButton';
import { errorKeyOf } from '../../domain/error-key';
import { isStrongPassword } from '../../domain/password';
import { useTranslation } from '../../i18n/useTranslation';
import { useChangePasswordMutation } from '../../queries/auth';
import { useSessionQuery } from '../../queries/session';
import page from '../../styles/page.module.css';
import { Button, ErrorLine, showToast, TextField } from '../../ui';
import styles from './change-password.module.css';

type FieldName = 'current' | 'next' | 'confirmation';

const blank: Record<FieldName, string> = { current: '', next: '', confirmation: '' };

export function ChangePasswordPage() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const username = useSessionQuery().data?.user.username ?? '';
	const save = useChangePasswordMutation();
	const [values, setValues] = useState(blank);
	const [left, setLeft] = useState<ReadonlySet<FieldName>>(new Set());
	const { current, next, confirmation } = values;
	const weak = !isStrongPassword(next);
	const mismatched = next !== confirmation;
	const wrongCurrent = isApiError(save.error) && save.error.code === 'invalid_credentials';
	const complete = Boolean(current && next && confirmation);

	const leave = (...names: FieldName[]) => setLeft((visited) => new Set([...visited, ...names]));
	const field = (name: FieldName) => ({
		type: 'password',
		value: values[name],
		onValueChange: (value: string) => {
			setValues((entered) => ({ ...entered, [name]: value }));
			save.reset();
		},
		onBlur: () => leave(name)
	});
	const submit = (event: FormEvent) => {
		event.preventDefault();
		leave('next', 'confirmation');
		if (!complete || weak || mismatched || save.isPending) return;
		save.mutate(
			{ currentPassword: current, newPassword: next },
			{
				onSuccess: () => {
					showToast(t('change_password_success'));
					void navigate('/settings', { replace: true });
				}
			}
		);
	};

	return (
		<div className={styles.page}>
			<BackButton fallback="/settings" label={t('settings_title')} />
			<div className={page.header}>
				<h1 className={page.title}>{t('change_password_title')}</h1>
			</div>
			<form noValidate className={styles.form} onSubmit={submit}>
				{save.isError && !wrongCurrent ? <ErrorLine message={t(errorKeyOf(save.error))} /> : null}
				<input type="text" hidden readOnly autoComplete="username" value={username} />
				<TextField
					{...field('current')}
					label={t('change_password_current')}
					autoComplete="current-password"
					error={wrongCurrent ? t('change_password_error_current') : null}
				/>
				<TextField
					{...field('next')}
					label={t('change_password_new')}
					autoComplete="new-password"
					error={left.has('next') && next && weak ? t('change_password_error_weak') : null}
				/>
				<TextField
					{...field('confirmation')}
					label={t('change_password_confirm')}
					autoComplete="new-password"
					error={left.has('confirmation') && confirmation && mismatched ? t('change_password_error_mismatch') : null}
				/>
				<div className={styles.save}>
					<Button type="submit" variant="primary" disabled={!complete} pending={save.isPending}>
						{t('change_password_save')}
					</Button>
				</div>
			</form>
		</div>
	);
}
