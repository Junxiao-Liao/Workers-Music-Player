import { expect, test } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, defaultTenantId, secondaryTenantId, uploadTracks } from './helpers/api';

test('playback transport and local-first queue reconcile with the server', async ({ page }) => {
	await authenticatePage(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	const stamp = Date.now();
	const tracks = await uploadTracks(
		page.request,
		[
			{ title: `Playback One ${stamp}`, artist: 'Playback Artist', seconds: 20 },
			{ title: `Playback Two ${stamp}`, artist: 'Playback Artist', seconds: 20 },
			{ title: `Playback Three ${stamp}`, artist: 'Playback Artist', seconds: 20 }
		],
		defaultTenantId
	);
	const added = await page.request.post(apiUrl('/api/queue/items'), {
		data: { trackIds: tracks.map((track) => track.id) }
	});
	expect(added.status(), await added.text()).toBe(201);
	const queued = await page.request.get(apiUrl('/api/queue'));
	const queuedBody = await queued.json();
	const firstItemId = queuedBody.items[0].id;
	const current = await page.request.patch(apiUrl(`/api/queue/items/${firstItemId}`), {
		data: { isCurrent: true }
	});
	expect(current.status(), await current.text()).toBe(200);
	await page.goto('/library');
	const playerBar = page.getByRole('region', { name: 'Player' });
	await expect(playerBar.getByText(`Playback One ${stamp}`)).toBeVisible({ timeout: 15000 });
	await playerBar.getByRole('button', { name: 'Play', exact: true }).click();
	await expect(playerBar.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
	await playerBar.getByRole('button', { name: 'Pause', exact: true }).click();
	await expect(playerBar.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
	await playerBar.getByRole('button', { name: 'Next', exact: true }).click();
	await expect(playerBar.getByText(`Playback Two ${stamp}`)).toBeVisible();
	await playerBar.getByRole('button', { name: 'Queue', exact: true }).click();
	const drawer = page.getByRole('complementary', { name: 'Queue' });
	await expect(drawer.getByText(`Playback Three ${stamp}`)).toBeVisible();
	await expect(drawer.getByRole('listitem')).toHaveCount(3);

	await expect.poll(async () => {
		const response = await page.request.get(apiUrl('/api/queue'));
		if (!response.ok()) return [];
		const body = await response.json();
		return body.items.map((item: { track: { title: string } }) => item.track.title);
	}, { timeout: 5000 }).toEqual([
		`Playback Two ${stamp}`,
		`Playback Three ${stamp}`,
		`Playback One ${stamp}`
	]);

	await drawer.getByRole('button', { name: 'Clear' }).click();
	await expect(page.getByText('Your queue is empty')).toBeVisible();
	await expect.poll(async () => {
		const response = await page.request.get(apiUrl('/api/queue'));
		const body = await response.json();
		return body.items.length;
	}, { timeout: 5000 }).toBe(0);

	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(drawer.getByRole('listitem')).toHaveCount(3);
	await expect.poll(async () => {
		const response = await page.request.get(apiUrl('/api/queue'));
		const body = await response.json();
		return body.items.map((item: { track: { title: string } }) => item.track.title);
	}, { timeout: 5000 }).toEqual([
		`Playback Two ${stamp}`,
		`Playback Three ${stamp}`,
		`Playback One ${stamp}`
	]);
});

test('looped playback advances through a direct-stream handoff without an ended event dependency', async ({ page }) => {
	await authenticatePage(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	const stamp = Date.now();
	const tracks = await uploadTracks(
		page.request,
		[
			{ title: `Wrap One ${stamp}`, artist: 'Wrap Artist', seconds: 12 },
			{ title: `Wrap Two ${stamp}`, artist: 'Wrap Artist', seconds: 12 }
		],
		defaultTenantId
	);
	const added = await page.request.post(apiUrl('/api/queue/items'), {
		data: { trackIds: tracks.map((track) => track.id) }
	});
	expect(added.status(), await added.text()).toBe(201);
	const queued = await page.request.get(apiUrl('/api/queue'));
	const queuedBody = await queued.json();
	await page.request.patch(apiUrl(`/api/queue/items/${queuedBody.items[0].id}`), {
		data: { isCurrent: true }
	});
	await page.goto('/library');
	const playerBar = page.getByRole('region', { name: 'Player' });
	await expect(playerBar.getByText(`Wrap One ${stamp}`)).toBeVisible();
	await playerBar.getByRole('button', { name: 'Play', exact: true }).click();
	const audio = page.locator('audio');
	await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).duration)).toBeGreaterThan(0);
	await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(false);
	await audio.evaluate((element) => {
		const media = element as HTMLAudioElement;
		media.currentTime = media.duration - 1;
	});
	await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).dataset.trackId), { timeout: 10000 }).toBe(tracks[1]!.id);
	await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).paused)).toBe(false);
	expect(await audio.evaluate((element) => (element as HTMLAudioElement).loop)).toBe(true);
	expect(await audio.evaluate((element) => (element as HTMLAudioElement).dataset.sourceUrl)).toContain(`/api/tracks/${tracks[1]!.id}/stream`);
	await expect(playerBar.getByText(`Wrap Two ${stamp}`)).toBeVisible();
});

test('synced lyrics render in the full player and support seek interactions', async ({ page }) => {
	await authenticatePage(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	const stamp = Date.now();
	const [track] = await uploadTracks(
		page.request,
		[
			{
				title: `Lyrics Playback ${stamp}`,
				artist: 'Lyrics Artist',
				seconds: 8,
				lyricsLrc: '[00:00.00]opening line\n[00:04.00]later line'
			}
		],
		defaultTenantId
	);
	await page.goto(`/library/${track!.id}`);
	await page.getByRole('main').getByRole('button', { name: 'Play', exact: true }).click();
	await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: 'Open player', exact: true }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByText('opening line', { exact: true })).toBeVisible();
	await expect(dialog.getByText('later line', { exact: true })).toBeVisible();
	await dialog.getByText('later line', { exact: true }).click();
	await expect(page.locator('audio')).toHaveJSProperty('paused', false);
	await expect.poll(() => page.locator('audio').evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(4);
	await expect(dialog.getByRole('button', { name: 'later line' })).toHaveAttribute('aria-current', 'true');
});

test('continue listening resumes the restored song where it stopped', async ({ page }) => {
	await authenticatePage(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	const [track] = await uploadTracks(page.request, [{ title: `Resume ${Date.now()}`, artist: 'Resume Artist', seconds: 60 }], defaultTenantId);
	await page.goto(`/library/${track!.id}`);
	await page.getByRole('main').getByRole('button', { name: 'Play', exact: true }).click();
	const player = page.getByRole('region', { name: 'Player' });
	const audio = page.locator('audio');
	await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
	await audio.evaluate((element) => {
		(element as HTMLAudioElement).currentTime = 40;
	});
	await player.getByRole('button', { name: 'Pause', exact: true }).click();
	const savedPosition = async () => {
		const home = (await (await page.request.get(apiUrl('/api/home'))).json()) as { continueListening: { track: { id: string }; lastPositionMs: number }[] };
		return home.continueListening.find((entry) => entry.track.id === track!.id)?.lastPositionMs ?? 0;
	};
	await expect.poll(savedPosition, { timeout: 20_000 }).toBeGreaterThanOrEqual(40_000);

	await page.goto('/');
	await expect(player.getByText(track!.title)).toBeVisible();
	await expect.poll(async () => Number(await player.getByRole('slider', { name: 'Seek' }).getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(40);
	await page.getByRole('main').getByRole('button', { name: new RegExp(track!.title) }).first().click();
	await expect(player.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
	await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(40);
});

test('a deleted song leaves the queue everywhere it stands', async ({ page }) => {
	await authenticatePage(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	const stamp = Date.now();
	const [kept, gone] = await uploadTracks(
		page.request,
		[
			{ title: `Kept ${stamp}`, seconds: 30 },
			{ title: `Gone ${stamp}`, seconds: 30 }
		],
		defaultTenantId
	);
	const added = await page.request.post(apiUrl('/api/queue/items'), { data: { trackIds: [gone!.id, kept!.id, gone!.id] } });
	expect(added.status(), await added.text()).toBe(201);
	const { items: queued } = (await (await page.request.get(apiUrl('/api/queue'))).json()) as { items: { id: string }[] };
	await page.request.patch(apiUrl(`/api/queue/items/${queued[0]!.id}`), { data: { isCurrent: true } });
	await page.goto('/library');
	await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: 'Queue', exact: true }).click();
	const queue = page.getByRole('complementary', { name: 'Queue' });
	await expect(queue.getByRole('listitem')).toHaveCount(3);
	await page.getByRole('row').filter({ hasText: gone!.title }).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	await expect(queue.getByRole('listitem')).toHaveCount(1);
	await expect(queue.getByText(kept!.title)).toBeVisible();
	await expect.poll(async () => {
		const { items } = (await (await page.request.get(apiUrl('/api/queue'))).json()) as { items: { track: { id: string } }[] };
		return items.map(({ track }) => track.id);
	}).toEqual([kept!.id]);
	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(queue.getByRole('listitem')).toHaveCount(3);
	await expect(queue.getByRole('listitem').first()).toContainText(kept!.title);
	await expect(queue.getByRole('listitem').filter({ hasText: gone!.title })).toHaveCount(2);
});

test('the queue spans songs from different libraries as one per-user list', async ({ page }) => {
	const admin = await createApiSession('admin');
	const stamp = Date.now();
	const [secondarySong] = await uploadTracks(admin, [{ title: `Cross Secondary ${stamp}`, artist: 'Cross Artist', seconds: 20 }], secondaryTenantId);
	await admin.dispose();
	await authenticatePage(page, 'member');
	await page.request.delete(apiUrl('/api/queue'));
	const [defaultSong] = await uploadTracks(page.request, [{ title: `Cross Default ${stamp}`, artist: 'Cross Artist', seconds: 20 }], defaultTenantId);
	const added = await page.request.post(apiUrl('/api/queue/items'), {
		data: { trackIds: [defaultSong!.id, secondarySong!.id] }
	});
	expect(added.status(), await added.text()).toBe(201);
	const queued = (await (await page.request.get(apiUrl('/api/queue'))).json()) as {
		items: { id: string; track: { id: string; tenantId: string; libraryName: string } }[];
	};
	expect(queued.items.map((item) => 'tenantId' in item)).toEqual([false, false]);
	expect(queued.items.map(({ track }) => ({ id: track.id, tenantId: track.tenantId, libraryName: track.libraryName }))).toEqual([
		{ id: defaultSong!.id, tenantId: defaultTenantId, libraryName: 'Default' },
		{ id: secondarySong!.id, tenantId: secondaryTenantId, libraryName: 'Secondary' }
	]);
	await page.request.patch(apiUrl(`/api/queue/items/${queued.items[0]!.id}`), { data: { isCurrent: true } });

	await page.goto(`/libraries/${defaultTenantId}`);
	const playerBar = page.getByRole('region', { name: 'Player' });
	await expect(playerBar.getByText(defaultSong!.title)).toBeVisible();
	await playerBar.getByRole('button', { name: 'Queue', exact: true }).click();
	const drawer = page.getByRole('complementary', { name: 'Queue' });
	await expect(drawer.getByRole('listitem')).toHaveCount(2);
	await expect(drawer.getByText(secondarySong!.title)).toBeVisible();

	await page.goto(`/libraries/${secondaryTenantId}`);
	await expect(playerBar.getByText(defaultSong!.title)).toBeVisible();
	await playerBar.getByRole('button', { name: 'Queue', exact: true }).click();
	await expect(drawer.getByRole('listitem')).toHaveCount(2);
	await playerBar.getByRole('button', { name: 'Next', exact: true }).click();
	await expect(playerBar.getByText(secondarySong!.title)).toBeVisible();
	await expect(page.locator('audio')).toHaveAttribute('data-track-id', secondarySong!.id);
});
