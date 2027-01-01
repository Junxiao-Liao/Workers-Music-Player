import { useLocation, useNavigate } from 'react-router';
import { chunk } from '../../chunk-recovery';
import { useTranslation } from '../../i18n/useTranslation';
import { showToast } from '../../ui';
import { noteFilesWanted } from './files-wanted';

export type ChosenFiles = { files: readonly File[]; fromFolder: boolean };

const loadIntake = chunk(() => import('./intake').then((module) => module.takeFiles));

const songsTabs: ReadonlySet<string> = new Set(['/library', '/artists']);

const reducedMotion = '(prefers-reduced-motion: reduce)';

const scrollToStrip = () => window.scrollTo({ top: 0, behavior: window.matchMedia(reducedMotion).matches ? 'instant' : 'smooth' });

export function useAddMusic(): (chosen: ChosenFiles) => void {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	return (chosen) => {
		const showStrip = () => (songsTabs.has(pathname) ? scrollToStrip() : void navigate('/library'));
		const take = (): Promise<void> =>
			loadIntake()
				.then((takeFiles) => takeFiles(chosen))
				.then(showStrip)
				.catch(() => showToast(t('state_error'), { tone: 'error', action: { label: t('state_retry'), onAction: () => void take() } }));
		noteFilesWanted();
		void take();
	};
}
