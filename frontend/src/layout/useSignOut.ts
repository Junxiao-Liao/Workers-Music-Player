import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useSignoutMutation } from '../queries/session';
import { showToast } from '../ui';

export function useSignOut() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const mutation = useSignoutMutation();
	return {
		pending: mutation.isPending,
		start: () =>
			mutation.mutate(undefined, {
				onSuccess: () => navigate('/signin', { replace: true }),
				onError: () => showToast(t('state_error'), { tone: 'error' })
			})
	};
}
