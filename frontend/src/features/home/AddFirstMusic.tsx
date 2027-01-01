import { chunk } from '../../chunk-recovery';
import { useTranslation } from '../../i18n/useTranslation';
import { Deferred, showToast } from '../../ui';

const loadAddMusic = chunk(() => import('../upload/AddMusicButton').then((module) => module.AddMusicButton));

export function AddFirstMusic() {
	const { t } = useTranslation();
	return (
		<Deferred
			load={loadAddMusic}
			props={{ look: 'primary' }}
			onFailed={(retry) => showToast(t('state_error'), { tone: 'error', action: { label: t('state_retry'), onAction: retry } })}
		/>
	);
}
