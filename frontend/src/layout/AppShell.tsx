import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { chunk } from '../chunk-recovery';
import { Deferred } from '../components/Deferred';
import { PlayerAudio } from '../components/player/PlayerAudio';
import { SongDialogHost } from '../features/songs/SongDialogHost';
import { useActiveLibrary } from '../hooks/useActiveLibrary';
import { useDesktop } from '../hooks/useDesktop';
import { useEdgeSwipeBack } from '../hooks/useEdgeSwipeBack';
import { useServerQueueBootstrap } from '../queries/queue';
import { usePlayerStore } from '../stores/player/player-store';
import { usePlayerUiStore } from '../stores/ui/player-ui';
import { showToast, UiProvider } from '../ui';
import { AddingStatus } from './AddingStatus';
import { AccountMenu } from './AccountMenu';
import { LibraryHeader } from './LibraryHeader';
import { NavLinks } from './NavLinks';
import { NoLibrary } from './NoLibrary';
import { sectionOf } from './navigation';
import styles from './shell.module.css';
import { useSessionPreferences } from './useSessionPreferences';

const loadPlayerSurface = chunk(() => import('../components/player/PlayerSurface').then((module) => module.PlayerSurface));

const accountSections: ReadonlySet<string> = new Set(['settings', 'admin']);

function Page() {
	const { id } = useActiveLibrary();
	const section = sectionOf(useLocation().pathname);
	return id || accountSections.has(section) ? <Outlet key={id} /> : <NoLibrary />;
}

export function AppShell() {
	const { t } = useTranslation();
	useServerQueueBootstrap();
	useEdgeSwipeBack();
	useSessionPreferences();
	const desktop = useDesktop();
	const { id } = useActiveLibrary();
	const loaded = usePlayerStore((state) => state.currentItemId !== null);
	const panelOpen = usePlayerUiStore((state) => state.queueOpen || state.fullPlayerOpen);

	return (
		<UiProvider>
			<PlayerAudio />
			<div className={styles.shell} data-player={loaded || undefined}>
				{desktop ? (
					<div className={styles.sidebar}>
						<LibraryHeader />
						{id ? <NavLinks className={styles.sideNav} linkClassName={styles.sideLink} /> : null}
						<div className={styles.sidebarEnd}>
							<AddingStatus />
							<AccountMenu />
						</div>
					</div>
				) : (
					<header className={styles.topBar}>
						<LibraryHeader />
						<AddingStatus compact />
						<AccountMenu compact />
					</header>
				)}
				<main className={styles.main}>
					<Page />
				</main>
				{!desktop && id ? <NavLinks className={styles.bottomNav} linkClassName={styles.bottomLink} /> : null}
			</div>
			{loaded || panelOpen ? (
				<Deferred
					load={loadPlayerSurface}
					props={{}}
					onFailed={(retry) => showToast(t('state_error'), { tone: 'error', action: { label: t('state_retry'), onAction: retry } })}
				/>
			) : null}
			<SongDialogHost />
			<ScrollRestoration />
		</UiProvider>
	);
}
