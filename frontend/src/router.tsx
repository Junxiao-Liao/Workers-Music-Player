import type { ComponentType } from 'react';
import { createBrowserRouter, createPath, Navigate } from 'react-router';
import { chunk, openingAfresh } from './chunk-recovery';
import { AppErrorPage, NotFoundPage } from './features/placeholder/AppErrorPage';
import { AppShell } from './layout/AppShell';
import { RequireAuth } from './layout/RequireAuth';

const intendedPath = () => createPath(router.state.navigation.location ?? window.location);

function page<Name extends string>(load: () => Promise<Record<Name, ComponentType>>, name: Name) {
	const open = openingAfresh(chunk(load), intendedPath);
	return () => open().then((module) => ({ Component: module[name] }));
}

const materialRoutes = page(() => import('./theme/AppThemeProvider'), 'MaterialRoutes');

export const router: ReturnType<typeof createBrowserRouter> = createBrowserRouter([
	{
		hydrateFallbackElement: <></>,
		errorElement: <AppErrorPage />,
		children: [
			{ path: 'design', lazy: page(() => import('./features/design/DesignGallery'), 'DesignGallery') },
			{ path: 'signin', lazy: page(() => import('./features/auth/SigninPage'), 'SigninPage') },
			{
				element: (
					<RequireAuth>
						<AppShell />
					</RequireAuth>
				),
				children: [
					{
						errorElement: <AppErrorPage />,
						children: [
							{ index: true, lazy: page(() => import('./features/home/HomePage'), 'HomePage') },
							{
								lazy: page(() => import('./features/songs/SongsLayout'), 'SongsLayout'),
								children: [
									{ path: 'library', lazy: page(() => import('./features/songs/SongsPage'), 'SongsPage') },
									{ path: 'artists', lazy: page(() => import('./features/artists/ArtistsPage'), 'ArtistsPage') }
								]
							},
							{ path: 'playlists', lazy: page(() => import('./features/playlists/PlaylistsPage'), 'PlaylistsPage') },
							{ path: 'search', lazy: page(() => import('./features/search/SearchPage'), 'SearchPage') },
							{ path: 'artists/:artistId', lazy: page(() => import('./features/artists/ArtistDetailPage'), 'ArtistDetailPage') },
							{
								lazy: materialRoutes,
								children: [
									{ path: 'library/:trackId', lazy: page(() => import('./features/tracks/TrackDetailPage'), 'TrackDetailPage') },
									{ path: 'playlists/:playlistId', lazy: page(() => import('./features/playlists/PlaylistDetailPage'), 'PlaylistDetailPage') },
									{ path: 'upload', lazy: page(() => import('./features/upload/UploadPage'), 'UploadPage') },
									{ path: 'settings', lazy: page(() => import('./features/settings/SettingsPage'), 'SettingsPage') },
									{ path: 'settings/change-password', lazy: page(() => import('./features/auth/ChangePasswordPage'), 'ChangePasswordPage') },
									{ path: 'admin', lazy: page(() => import('./features/admin/AdminPage'), 'AdminPage') }
								]
							},
							{ path: 'tenants', element: <Navigate to="/" replace /> },
							{ path: '*', element: <NotFoundPage /> }
						]
					}
				]
			}
		]
	}
]);
