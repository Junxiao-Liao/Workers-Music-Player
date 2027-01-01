import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { chunk } from '../chunk-recovery';
import { PlayerAudio } from '../components/player/PlayerAudio';
import { isPlayerEntry } from '../components/player/player-mark';
import { SongDialogHost } from '../features/songs/SongDialogHost';
import { useActiveLibrary } from '../hooks/useActiveLibrary';
import { useDesktop } from '../hooks/useDesktop';
import { useTranslation } from '../i18n/useTranslation';
import { useServerQueueBootstrap } from '../queries/queue';
import { usePlayerStore } from '../stores/player/player-store';
import { usePlayerUiStore } from '../stores/ui/player-ui';
import { Deferred, showToast, UiProvider } from '../ui';
import { AddingStatus } from './AddingStatus';
import { AccountMenu } from './AccountMenu';
import { LibraryHeader } from './LibraryHeader';
import { NavLinks } from './NavLinks';
import { NoLibrary } from './NoLibrary';
import { navItems, sectionOf, sideItems } from './navigation';
import styles from './shell.module.css';
import { useSessionPreferences } from './useSessionPreferences';

const loadPlayerSurface = chunk(() => import('../components/player/PlayerSurface').then((module) => module.PlayerSurface));
const loadEdgeSwipeBack = chunk(() => import('./EdgeSwipeBack').then((module) => module.EdgeSwipeBack));

const accountSections: ReadonlySet<string> = new Set(['settings', 'admin']);

function Page() {
	const { id } = useActiveLibrary();
	const section = sectionOf(useLocation().pathname);
	return id || accountSections.has(section) ? <Outlet key={id} /> : <NoLibrary />;
}

export function AppShell() {
	const { t } = useTranslation();
	useServerQueueBootstrap();
	useSessionPreferences();
	const desktop = useDesktop();
	const { id } = useActiveLibrary();
	const loaded = usePlayerStore((state) => state.currentItemId !== null);
	const queueOpen = usePlayerUiStore((state) => state.queueOpen);
	const playerOpen = isPlayerEntry(useLocation().state);

	return (
		<UiProvider>
			<PlayerAudio />
			<div className={styles.shell} data-player={loaded || undefined}>
				{desktop ? (
					<div className={styles.sidebar}>
						<LibraryHeader />
						{id ? <NavLinks items={sideItems} className={styles.sideNav} linkClassName={styles.sideLink} /> : null}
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
				{!desktop && id ? <NavLinks items={navItems} className={styles.bottomNav} linkClassName={styles.bottomLink} /> : null}
				{loaded ? <div aria-hidden className={styles.playerPlace} /> : null}
			</div>
			{loaded || queueOpen || playerOpen ? (
				<Deferred
					load={loadPlayerSurface}
					props={{}}
					onFailed={(retry) => showToast(t('state_error'), { tone: 'error', action: { label: t('state_retry'), onAction: retry } })}
				/>
			) : null}
			<Deferred load={loadEdgeSwipeBack} props={{}} />
			<SongDialogHost />
			<ScrollRestoration />
		</UiProvider>
	);
}
