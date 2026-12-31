import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { preloadChunksWhenIdle } from './chunk-recovery';
import { queryClient, queryPersistence } from './queries/query-client';
import { router } from './router';
import { ThemeModeProvider } from './ui/theme/ThemeModeProvider';
import './ui/tokens/index.css';
import './styles/base.css';
import './i18n';

const root = document.getElementById('root');
if (!root) throw new Error('Root element missing.');

preloadChunksWhenIdle();

createRoot(root).render(
	<StrictMode>
		<PersistQueryClientProvider client={queryClient} persistOptions={queryPersistence}>
			<ThemeModeProvider>
				<RouterProvider router={router} />
			</ThemeModeProvider>
		</PersistQueryClientProvider>
	</StrictMode>
);
