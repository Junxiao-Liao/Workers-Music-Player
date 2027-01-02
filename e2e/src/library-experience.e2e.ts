import { expect, test, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, defaultTenantId, uploadTrack } from './helpers/api';

async function swipeBackFromLeftEdge(page: Page) {
	await page.evaluate(() => {
		const target = document.elementFromPoint(4, 420) ?? document.body;
		const touch = (x: number, y: number) => new Touch({ identifier: 7, target, clientX: x, clientY: y });
		const dispatch = (type: string, x: number, y: number, active: boolean) => {
			const changed = [touch(x, y)];
			target.dispatchEvent(new TouchEvent(type, {
				touches: active ? changed : [],
				targetTouches: active ? changed : [],
				changedTouches: changed,
				bubbles: true,
				cancelable: true
			}));
		};
		dispatch('touchstart', 4, 420, true);
		dispatch('touchmove', 38, 424, true);
		dispatch('touchmove', 104, 428, true);
		dispatch('touchend', 104, 428, false);
	});
}

function streamNames(stamp: number, count: number) {
	const edges = ['99', 'Alpha', '阿', '王', 'Zulu'];
	const middle = Array.from({ length: count - edges.length }, () => 'Maze');
	return [...edges.slice(0, 3), ...middle, ...edges.slice(3)].map((word, index) => `${word} Stream ${stamp} ${String(index + 1).padStart(3, '0')}`);
}

async function uploadManyTracks(stamp: number, count: number) {
	const names = streamNames(stamp, count);
	const inputs = names.map((name) => ({ title: name, artist: name, seconds: 0.2 }));
	const api = await createApiSession('admin');
	try {
		const tracks = [];
		for (let offset = 0; offset < inputs.length; offset += 8) {
			const batch = inputs.slice(offset, offset + 8);
			tracks.push(...await Promise.all(batch.map((input) => uploadTrack(api, input, defaultTenantId))));
		}
		return tracks;
	} finally {
		await api.dispose();
	}
}

test('mobile track detail exposes an in-app return control inside the viewport', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const [track] = await Promise.all([
		uploadTrack(page.request, {
			title: `Return detail ${stamp}`,
			artist: 'Return Artist',
			seconds: 1
		}, defaultTenantId)
	]);

	await page.goto(`/library/${track!.id}`);
	const back = page.getByRole('main').getByRole('button', { name: 'Songs' });
	await expect(back).toBeVisible();
	const box = await back.boundingBox();
	expect(box).not.toBeNull();
	expect(box!.x).toBeGreaterThanOrEqual(0);
	expect(box!.y).toBeGreaterThanOrEqual(0);
	expect(box!.y + box!.height).toBeLessThanOrEqual(844);
	await back.click();
	await expect(page).toHaveURL(/\/library$/);

	await page.getByRole('row').filter({ hasText: `Return detail ${stamp}` }).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: 'Details' }).click();
	await expect(page).toHaveURL(new RegExp(`/library/${track!.id}$`));
	await swipeBackFromLeftEdge(page);
	await expect(page).toHaveURL(/\/library$/);

	await page.goto(`/library/${track!.id}`);
	await expect(page.getByRole('main').getByRole('button', { name: 'Songs' })).toBeVisible();
	await expect(async () => {
		await swipeBackFromLeftEdge(page);
		await expect(page).toHaveURL(/\/library$/, { timeout: 2_000 });
	}).toPass();
});

test('library streams every page in the background and restores its local copy', async ({ page }) => {
	await authenticatePage(page, 'admin');
	await page.addInitScript(() => {
		const nativeFetch = window.fetch.bind(window);
		window.fetch = (input, init) => {
			const rawUrl = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
			const url = new URL(rawUrl, window.location.origin);
			if (window.localStorage.getItem('workers-music-player-e2e-offline-tracks') === '1' && (url.pathname === '/api/tracks' || url.pathname === '/api/auth/session')) {
				return Promise.reject(new TypeError('Offline track list'));
			}
			return nativeFetch(input, init);
		};
	});
	const stamp = Date.now();
	const tracks = await uploadManyTracks(stamp, 101);
	expect(tracks).toHaveLength(101);

	await page.goto('/library?sort=title:asc');
	await page.getByLabel('Search songs').fill(`Stream ${stamp}`);
	await expect(page.getByText('101 songs', { exact: true })).toBeVisible({ timeout: 25_000 });
	await expect(page.getByText('End of library')).toHaveCount(0);

	type PersistedQuerySnapshot = {
		queryKey?: unknown;
		state?: { data?: { pages?: unknown[] } };
	};
	await expect.poll(async () => page.evaluate(async ({ expectedQuery, expectedFirstTitle, expectedLastTitle }) => {
		const database = await new Promise<IDBDatabase>((resolve, reject) => {
			const request = indexedDB.open('keyval-store');
			request.onerror = () => reject(request.error);
			request.onsuccess = () => resolve(request.result);
		});
		if (!database.objectStoreNames.contains('keyval')) {
			database.close();
			return false;
		}
		const value = await new Promise<unknown>((resolve, reject) => {
			const request = database.transaction('keyval', 'readonly').objectStore('keyval').get('workers-music-player-library-cache');
			request.onerror = () => reject(request.error);
			request.onsuccess = () => resolve(request.result);
		});
		database.close();
		if (typeof value !== 'string') return false;
		const persisted = JSON.parse(value) as { clientState?: { queries?: PersistedQuerySnapshot[] } };
		return (persisted.clientState?.queries ?? []).some((query) => {
			const data = JSON.stringify(query.state?.data);
			return JSON.stringify(query.queryKey).includes(`"q":"${expectedQuery}"`) &&
				(query.state?.data?.pages?.length ?? 0) === 2 &&
				data.includes(expectedFirstTitle) &&
				data.includes(expectedLastTitle);
		});
	}, { expectedQuery: `Stream ${stamp}`, expectedFirstTitle: `99 Stream ${stamp} 001`, expectedLastTitle: `Zulu Stream ${stamp} 101` }), { timeout: 10_000 }).toBe(true);

	await page.evaluate(() => window.localStorage.setItem('workers-music-player-e2e-offline-tracks', '1'));
	await page.reload();
	await expect(page.getByLabel('Search songs')).toHaveValue(`Stream ${stamp}`);
	await expect(page.getByText('101 songs', { exact: true })).toBeVisible({ timeout: 15_000 });
	await expect(page.getByText(`99 Stream ${stamp} 001`).first()).toBeVisible();
	await expect(page.getByText('Offline copy')).toBeVisible();
	await page.evaluate(() => window.localStorage.removeItem('workers-music-player-e2e-offline-tracks'));
	await page.getByRole('button', { name: 'Retry' }).click();
	await expect(page.getByText('Offline copy')).toBeHidden();
});

test('long title lists follow the alphabet in both scripts and jump by letter', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await authenticatePage(page, 'admin');
	const stamp = Date.now();
	await uploadManyTracks(stamp, 101);
	const titled = await page.request.get(apiUrl(`/api/tracks?q=${encodeURIComponent(`Stream ${stamp}`)}&sort=title:asc&limit=100`));
	const { items, nextCursor } = (await titled.json()) as { items: { title: string }[]; nextCursor: string };
	const lastPage = await page.request.get(apiUrl(`/api/tracks?q=${encodeURIComponent(`Stream ${stamp}`)}&sort=title:asc&limit=100&cursor=${encodeURIComponent(nextCursor)}`));
	const ordered = [...items, ...((await lastPage.json()) as { items: { title: string }[] }).items].map(({ title }) => title);
	expect([...new Set(ordered.map((title) => title.split(' ')[0]))]).toEqual(['99', 'Alpha', '阿', 'Maze', '王', 'Zulu']);

	const rail = page.getByRole('navigation', { name: 'Jump to letter' });
	const song = (word: string) => page.getByRole('row').filter({ hasText: `${word} Stream ${stamp}` }).first();
	await page.goto('/library?sort=title:asc');
	await page.getByRole('button', { name: 'Search songs' }).click();
	await page.getByRole('searchbox', { name: 'Search songs' }).fill(`Stream ${stamp}`);
	await expect(page.getByText('101 songs', { exact: true })).toBeVisible({ timeout: 20_000 });
	await expect(rail.getByRole('button')).toHaveText(['#', 'A', 'M', 'W', 'Z']);
	await rail.getByRole('button', { name: 'W' }).click();
	await expect(song('王')).toBeInViewport();
	await rail.getByRole('button', { name: 'A', exact: true }).click();
	await expect(song('Alpha')).toBeInViewport();
	const target = await rail.getByRole('button', { name: 'M' }).boundingBox();
	expect(Math.min(target!.width, target!.height)).toBeGreaterThanOrEqual(24);

	await page.goto('/library?sort=createdAt:desc');
	await page.getByRole('button', { name: 'Search songs' }).click();
	await page.getByRole('searchbox', { name: 'Search songs' }).fill(`Stream ${stamp}`);
	await expect(page.getByText('101 songs', { exact: true })).toBeVisible({ timeout: 20_000 });
	await expect(rail).toHaveCount(0);

	await page.goto('/artists');
	await page.getByRole('button', { name: 'Search artists' }).click();
	await page.getByRole('searchbox', { name: 'Search artists' }).fill(`Stream ${stamp}`);
	await rail.getByRole('button', { name: 'Z', exact: true }).click();
	await expect(page.getByRole('link', { name: `Zulu Stream ${stamp}` })).toBeInViewport();
});
