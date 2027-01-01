import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { isApiError } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { useDemoSigninMutation, useSigninMutation } from '../../queries/auth';
import { useSessionQuery } from '../../queries/session';
import page from '../../styles/page.module.css';
import { Artwork, Button, ErrorLine, TextField } from '../../ui';
import styles from './signin.module.css';

const errorKeys: Record<string, string> = {
	account_disabled: 'signin_error_disabled',
	rate_limited: 'signin_error_rate_limited',
	not_found: 'signin_error_demo_not_found',
	invalid_credentials: 'signin_error_invalid',
	validation_failed: 'signin_error_invalid'
};

const errorKeyOf = (error: unknown): string => (isApiError(error) ? errorKeys[error.code] : undefined) ?? 'state_error';

const returnPath = (state: unknown): string => (typeof state === 'object' && state !== null && 'from' in state ? String(state.from) : '/');

export function SigninPage() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const from = returnPath(useLocation().state);
	const session = useSessionQuery();
	const signin = useSigninMutation();
	const demo = useDemoSigninMutation();
	const [username, setUsername] = useState('');
	const [password, setPassword] = useState('');
	const error = signin.error ?? demo.error;
	const enter = () => void navigate(from, { replace: true });
	const isSignedIn = session.isSuccess && session.dataUpdatedAt > 0;

	useEffect(() => {
		if (isSignedIn) void navigate(from, { replace: true });
	}, [isSignedIn, navigate, from]);

	const submit = (event: FormEvent) => {
		event.preventDefault();
		if (!username.trim() || !password) return;
		demo.reset();
		signin.mutate({ username: username.trim(), password }, { onSuccess: enter });
	};
	const listen = () => {
		signin.reset();
		demo.mutate(undefined, { onSuccess: enter });
	};

	return (
		<main className={styles.screen}>
			<div className={styles.stage}>
				<div className={styles.sleeve}>
					<Artwork name={t('signin_title')} size="fill" />
				</div>
				<form noValidate className={styles.form} onSubmit={submit}>
					<h1 className={page.hidden}>{t('signin_title')}</h1>
					{error ? <ErrorLine message={t(errorKeyOf(error))} /> : null}
					<TextField
						label={t('auth_username')}
						value={username}
						onValueChange={setUsername}
						autoComplete="username"
						autoCapitalize="none"
						autoCorrect="off"
						spellCheck={false}
						autoFocus
					/>
					<TextField label={t('auth_password')} type="password" value={password} onValueChange={setPassword} autoComplete="current-password" />
					<Button type="submit" variant="primary" wide pending={signin.isPending} disabled={demo.isPending || !username.trim() || !password}>
						{t('signin_submit')}
					</Button>
					<Button wide pending={demo.isPending} disabled={signin.isPending} onClick={listen}>
						{t('signin_demo_button')}
					</Button>
				</form>
			</div>
		</main>
	);
}
