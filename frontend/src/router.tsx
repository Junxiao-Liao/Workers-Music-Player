import type { ComponentType } from 'react';
import { createBrowserRouter, createPath, Navigate, Outlet } from 'react-router';
import { chunk, openingAfresh } from './chunk-recovery';
import { AppErrorPage, AppErrorScreen, NotFoundPage } from './features/placeholder/AppErrorPage';
import { RequireAuth } from './layout/RequireAuth';

const intendedPath = () => createPath(router.state.navigation.location ?? window.location);

function page<Name extends string>(load: () => Promise<Record<Name, ComponentType>>, name: Name) {
	return pageOf(chunk(load), name);
}

function pageOf<Name extends string>(load: () => Promise<Record<Name, ComponentType>>, name: Name) {
	const open = openingAfresh(load, intendedPath);
	return () => open().then((module) => ({ Component: module[name] }));
}

export const router: ReturnType<typeof createBrowserRouter> = createBrowserRouter([
	{
		hydrateFallbackElement: <></>,
		errorElement: <AppErrorScreen />,
		children: [
			{ path: 'design', lazy: pageOf(() => import('./features/design/DesignGallery'), 'DesignGallery') },
			{ path: 'signin', lazy: page(() => import('./features/auth/SigninPage'), 'SigninPage') },
			{
				element: (
					<RequireAuth>
						<Outlet />
					</RequireAuth>
				),
				children: [
					{
						lazy: page(() => import('./layout/AppShell'), 'AppShell'),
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
									{ path: 'queue', lazy: page(() => import('./features/queue/QueuePage'), 'QueuePage') },
									{ path: 'artists/:artistId', lazy: page(() => import('./features/artists/ArtistDetailPage'), 'ArtistDetailPage') },
									{ path: 'library/:trackId', lazy: page(() => import('./features/tracks/TrackDetailPage'), 'TrackDetailPage') },
									{ path: 'playlists/:playlistId', lazy: page(() => import('./features/playlists/PlaylistDetailPage'), 'PlaylistDetailPage') },
									{ path: 'upload', lazy: page(() => import('./features/upload/UploadPage'), 'UploadPage') },
									{ path: 'settings', lazy: page(() => import('./features/settings/SettingsPage'), 'SettingsPage') },
									{ path: 'settings/change-password', lazy: page(() => import('./features/auth/ChangePasswordPage'), 'ChangePasswordPage') },
									{
										path: 'admin',
										lazy: page(() => import('./features/admin/AdminLayout'), 'AdminLayout'),
										children: [
											{ index: true, element: <Navigate to="/admin/people" replace /> },
											{ path: 'people', lazy: page(() => import('./features/admin/people/PeoplePage'), 'PeoplePage') },
											{ path: 'libraries', lazy: page(() => import('./features/admin/libraries/LibrariesPage'), 'LibrariesPage') },
											{ path: 'storage', lazy: page(() => import('./features/admin/storage/StoragePage'), 'StoragePage') }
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
		]
	}
]);
