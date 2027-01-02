import { chunk } from '../../chunk-recovery';
import { currentPath, openPage } from '../../components/player/open-page';
import { useTranslation } from '../../i18n/useTranslation';
import { showToast } from '../../ui';
import type { ChosenFiles } from './chosen-files';
import { noteFilesWanted } from './files-wanted';
import { rememberUploadLibrary } from './last-upload-library';

const loadIntake = chunk(() => import('./intake').then((module) => module.takeFiles));

const reducedMotion = '(prefers-reduced-motion: reduce)';

const scrollToStrip = () => window.scrollTo({ top: 0, behavior: window.matchMedia(reducedMotion).matches ? 'instant' : 'smooth' });

const showsStripFor = (libraryId: string, pathname: string) => ['/library', '/artists', `/libraries/${libraryId}`].includes(pathname);

export function useStartUpload(): (libraryId: string, chosen: ChosenFiles) => void {
	const { t } = useTranslation();
	return (libraryId, chosen) => {
		const showStrip = () => (showsStripFor(libraryId, currentPath()) ? scrollToStrip() : openPage('/library'));
		const take = (): Promise<void> =>
			loadIntake()
				.then((takeFiles) => takeFiles(libraryId, chosen))
				.then(showStrip)
				.catch(() => showToast(t('state_error'), { tone: 'error', action: { label: t('state_retry'), onAction: () => void take() } }));
		noteFilesWanted();
		rememberUploadLibrary(libraryId);
		void take();
	};
}
