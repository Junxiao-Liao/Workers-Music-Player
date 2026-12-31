import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, uploadTrack, type Track } from './helpers/api';
import { createAccount, createLibrary, signIn } from './helpers/libraries';
import { coverFile, lyricsFile, songFile, type BrowserFile } from './helpers/song-files';

const converted = { timeout: 45_000 };

const chooseFiles = (page: Page, files: BrowserFile[]) => page.locator('input[type="file"][accept*=".lrc"]').first().setInputFiles(files);

const rowOf = (page: Page, title: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: title });

const songNamed = async (page: Page, title: string) => {
	const response = await page.request.get(apiUrl('/api/tracks'), { params: { q: title } });
	const { items } = (await response.json()) as { items: (Track & { contentType: string })[] };
	return items[0]!;
};

const refuseDuplicate = async (page: Page, file: BrowserFile) => {
	await chooseFiles(page, [file]);
	await expect(page.getByText('Already in library')).toBeVisible(converted);
};

test('songs arrive with their tags, covers and lyrics and can be played at once', async ({ page }) => {
	await authenticatePage(page);
	const stamp = Date.now();
	const tagged = `Tagged ${stamp}`;
	const plain = `Plain ${stamp}`;
	const corrected = `Corrected ${stamp}`;
	const taggedFile = songFile({ name: 'one.flac', frequency: 330, tags: { title: tagged, artist: 'Tag Artist', album: 'Tag Album', track: '4', date: '2011' } });

	await page.goto('/upload');
	await expect(page.getByRole('heading', { name: 'Add music' })).toBeVisible();
	await chooseFiles(page, [
		taggedFile,
		songFile({ name: `${plain}.flac`, frequency: 440 }),
		lyricsFile(`${plain}.lrc`, '[00:00.50]Matched line\n[00:01.50]Second line')
	]);
	await expect(rowOf(page, tagged)).toContainText('Tag Artist · Tag Album');
	await expect(rowOf(page, tagged).locator('img')).toBeVisible();
	await expect(rowOf(page, plain)).toContainText('No artist');
	await expect(rowOf(page, plain).getByRole('img', { name: 'Lyrics' })).toBeVisible();

	await rowOf(page, plain).getByRole('button', { name: 'Edit' }).click();
	const form = page.getByRole('dialog', { name: 'Edit song' });
	await expect(form.getByLabel('Lyrics', { exact: true })).toHaveValue(/Matched line/);
	await form.getByLabel('Title').fill(corrected);
	await form.getByLabel('Artists').fill('First Singer, Second Singer');
	await form.getByRole('button', { name: 'Save' }).click();
	await expect(rowOf(page, corrected)).toContainText('First Singer, Second Singer');

	await page.getByRole('button', { name: 'Add 2 songs' }).click();
	await expect(page.getByText('Added', { exact: true })).toHaveCount(2, converted);

	const taggedSong = await songNamed(page, tagged);
	expect(taggedSong).toMatchObject({ album: 'Tag Album', trackNumber: 4, year: 2011, status: 'ready' });
	expect(taggedSong.coverUrl).toBeTruthy();
	const correctedSong = await songNamed(page, corrected);
	expect(correctedSong.artists.map(({ name }) => name)).toEqual(['First Singer', 'Second Singer']);
	expect(correctedSong.lyricsStatus).toBe('synced');

	await page.getByRole('button', { name: 'Play now' }).click();
	await expect(page.getByRole('region', { name: 'Player' }).getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
	await expect(page.locator('audio')).toHaveJSProperty('paused', false);
	await page.getByRole('button', { name: 'Add to playlist' }).click();
	await expect(page.getByRole('dialog', { name: 'Add to playlist' })).toBeVisible();
	await page.keyboard.press('Escape');

	await refuseDuplicate(page, taggedFile);
});

test('a song from another library is added without sending it again', async ({ page, context }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'copier');
	const first = await createLibrary(admin, owner);
	const second = await createLibrary(admin, owner);
	const { api, token } = await signIn(owner);
	const file = songFile({ name: 'shared.flac', frequency: 520, tags: { title: 'Shared Song', artist: 'Shared Artist' } });
	await api.post(apiUrl('/api/auth/switch-tenant'), { data: { tenantId: first.id } });
	const created = await api.post(apiUrl('/api/tracks'), {
		multipart: { file, title: 'Shared Song', artistNames: 'Shared Artist', originalSha256: createHash('sha256').update(file.buffer).digest('hex') }
	});
	expect(created.status(), await created.text()).toBe(201);
	const { id } = (await created.json()) as Track;
	const finalized = await api.post(apiUrl(`/api/tracks/${id}/finalize`), { data: { durationMs: 3000 } });
	expect(finalized.status(), await finalized.text()).toBe(200);
	await api.post(apiUrl('/api/auth/switch-tenant'), { data: { tenantId: second.id } });

	const origin = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173';
	await context.addCookies([{ name: 'session', value: token, url: origin }]);
	const sent: string[] = [];
	page.on('request', (request) => {
		if (request.method() === 'POST') sent.push(new URL(request.url()).pathname);
	});
	await page.goto('/upload');
	await chooseFiles(page, [file]);
	await expect(page.getByText('Ready')).toBeVisible(converted);
	await page.getByRole('button', { name: 'Add 1 song' }).click();
	await expect(page.getByText('Added', { exact: true })).toBeVisible(converted);
	expect(sent).toContain('/api/uploads/reuse');
	expect(sent).not.toContain('/api/uploads/song');
	await rowOf(page, 'Shared Song').getByRole('link').click();
	await expect(page.getByRole('heading', { name: 'Shared Song' })).toBeVisible();
	await expect(page.getByRole('main').locator('img').first()).toBeVisible();
	await api.dispose();
	await admin.dispose();
});

test('each failure says why in one line and can be retried', async ({ page }) => {
	await authenticatePage(page);
	const title = `Retried ${Date.now()}`;
	let answer: 'full' | 'offline' | 'normal' = 'full';
	await page.route('**/api/uploads/space*', (route) => {
		if (answer === 'full') return route.fulfill({ json: { fits: false } });
		return answer === 'offline' ? route.abort() : route.continue();
	});
	await page.goto('/upload');
	await chooseFiles(page, [
		songFile({ name: 'retry.flac', frequency: 610, tags: { title } }),
		{ name: 'broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(4000, 7) }
	]);
	await expect(rowOf(page, 'broken.mp3').getByRole('alert')).toHaveText('This file is damaged.', converted);
	await expect(rowOf(page, 'broken.mp3').getByRole('button', { name: 'Retry' })).toHaveCount(0);
	await rowOf(page, 'broken.mp3').getByRole('button', { name: 'Remove' }).click();
	await expect(rowOf(page, 'broken.mp3')).toHaveCount(0);

	await page.getByRole('button', { name: 'Add 1 song' }).click();
	await expect(rowOf(page, title).getByRole('alert')).toHaveText('Not enough space.', converted);
	answer = 'offline';
	await rowOf(page, title).getByRole('button', { name: 'Retry' }).click();
	await expect(rowOf(page, title).getByRole('alert')).toHaveText("Couldn't send this song.");
	answer = 'normal';
	await rowOf(page, title).getByRole('button', { name: 'Retry' }).click();
	await expect(page.getByText('Added', { exact: true })).toBeVisible(converted);

	await chooseFiles(page, [{ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('notes') }]);
	await expect(page.getByRole('region', { name: 'Notifications' })).toContainText("This file type isn't supported.");
	await chooseFiles(page, [songFile({ name: 'mixed.flac', frequency: 640 }), { name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('notes') }]);
	await expect(page.getByRole('region', { name: 'Notifications' })).toContainText("1 file wasn't added.");
});

test('adding continues on other screens and closing the page asks first', async ({ page }) => {
	await authenticatePage(page);
	const title = `Background ${Date.now()}`;
	const held = Promise.withResolvers<void>();
	await page.route('**/api/uploads/space*', async (route) => {
		await held.promise;
		await route.continue();
	});
	await page.goto('/upload');
	const dropped = songFile({ name: 'dropped.flac', frequency: 700, tags: { title } });
	const transfer = await page.evaluateHandle(({ name, type, base64 }) => {
		const data = new DataTransfer();
		data.items.add(new File([Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))], name, { type }));
		return data;
	}, { name: dropped.name, type: dropped.mimeType, base64: dropped.buffer.toString('base64') });
	await page.getByText('Drop audio files here').dispatchEvent('drop', { dataTransfer: transfer });
	await expect(rowOf(page, title)).toBeVisible();
	await page.getByRole('button', { name: 'Add 1 song' }).click();
	await expect(page.getByText('Sending')).toBeVisible(converted);

	const question = page.waitForEvent('dialog');
	const reload = page.reload().catch(() => null);
	const dialog = await question;
	expect(dialog.type()).toBe('beforeunload');
	await dialog.dismiss();
	await reload;

	await page.getByRole('navigation').getByRole('link', { name: 'Songs' }).first().click();
	await expect(page.getByRole('link', { name: 'Adding 1 song' })).toBeVisible();
	held.resolve();
	await expect(page.getByText('1 song added.')).toBeVisible(converted);
	await expect(page.getByRole('row').filter({ hasText: title })).toBeVisible();
	await page.getByRole('button', { name: 'Play now' }).click();
	await expect(page.getByRole('region', { name: 'Player' }).getByText(title)).toBeVisible();
	await page.getByRole('link', { name: 'Add music' }).click();
	await expect(rowOf(page, title)).toContainText('Added');
	await page.getByRole('navigation').getByRole('link', { name: 'Songs' }).first().click();
	await page.getByRole('link', { name: 'Add music' }).click();
	await expect(page.getByText('Drop audio files here')).toBeVisible();
});

test('a song can be corrected, deleted and brought back', async ({ page }) => {
	await authenticatePage(page);
	const stamp = Date.now();
	const renamed = `Detail Renamed ${stamp}`;
	const track = await uploadTrack(page.request, {
		title: `Detail Original ${stamp}`,
		artist: 'Original, The Artist',
		album: 'Original Album',
		lyricsLrc: '[00:01.00]first line\n[00:02.00]second line'
	});
	await page.goto('/library');
	await page.getByLabel('Search songs').fill(track.title);
	await page.getByRole('row').filter({ hasText: track.title }).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: 'Details' }).click();
	await expect(page.getByRole('heading', { name: track.title })).toBeVisible();
	await expect(page.getByText('first line')).toBeVisible();

	const form = page.getByRole('dialog', { name: 'Edit song' });
	const save = form.getByRole('button', { name: 'Save' });
	await page.getByRole('button', { name: 'Edit', exact: true }).click();
	await form.getByLabel('Year').fill('12');
	await expect(form.getByText('Enter a year from 1900 to 2100.')).toBeVisible();
	await expect(save).toBeDisabled();
	await form.getByLabel('Title').fill(renamed);
	await form.getByLabel('Artists').fill('Corrected Artist, Second Artist');
	await form.getByLabel('Album').fill('Corrected Album');
	await form.getByLabel('Track number').fill('7');
	await form.getByLabel('Year').fill('2024');
	await form.getByLabel('Genre').fill('Jazz');
	await form.locator('input[accept="image/*"]').setInputFiles(coverFile('red'));
	await expect(form.getByRole('img', { name: 'Cover' })).toBeVisible();
	await form.locator('input[accept*=".lrc"]').setInputFiles(lyricsFile('new.lrc', '[00:01.00]replaced line'));
	await expect(form.getByLabel('Lyrics', { exact: true })).toHaveValue(/replaced line/);
	await save.click();
	await expect(form).toBeHidden();
	await expect(page.getByRole('heading', { name: renamed })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Second Artist' })).toBeVisible();
	await expect(page.getByText('replaced line')).toBeVisible();
	const facts = page.getByLabel('Song details');
	await expect(facts).toContainText('2024');
	await expect(facts).toContainText('Jazz');
	const edited = await songNamed(page, renamed);
	expect(edited).toMatchObject({ album: 'Corrected Album', trackNumber: 7 });
	const cover = await page.request.get(apiUrl(edited.coverUrl!));
	expect(cover.status()).toBe(200);

	await page.getByRole('button', { name: 'Edit', exact: true }).click();
	await form.getByRole('button', { name: 'Remove cover' }).click();
	await form.getByLabel('Lyrics', { exact: true }).fill('');
	await save.click();
	await expect(form).toBeHidden();
	expect(await songNamed(page, renamed)).toMatchObject({ coverUrl: null, lyricsStatus: 'none' });
	await expect(page.getByText('replaced line')).toBeHidden();

	await page.getByRole('main').getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	await expect(page).toHaveURL(/\/library$/);
	await expect(page.getByRole('row').filter({ hasText: renamed })).toHaveCount(0);
	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(page.getByRole('row').filter({ hasText: renamed })).toBeVisible();
});

test('only editors can change a cover', async () => {
	const [admin, viewer] = [await createApiSession('admin'), await createApiSession('viewer')];
	const { id } = await uploadTrack(admin, { title: `Cover Rules ${Date.now()}` });
	const cover = apiUrl(`/api/tracks/${id}/cover`);
	expect((await viewer.put(cover, { multipart: { cover: coverFile('blue') } })).status()).toBe(403);
	expect((await viewer.delete(cover)).status()).toBe(403);
	expect((await admin.put(cover, { multipart: { cover: { name: 'cover.txt', mimeType: 'text/plain', buffer: Buffer.from('no') } } })).status()).toBe(415);
	const first = (await (await admin.put(cover, { multipart: { cover: coverFile('blue') } })).json()) as Track;
	const second = (await (await admin.put(cover, { multipart: { cover: coverFile('green') } })).json()) as Track;
	expect(first.coverUrl).not.toBe(second.coverUrl);
	const removed = (await (await admin.delete(cover)).json()) as Track;
	expect(removed.coverUrl).toBeNull();
	await admin.dispose();
	await viewer.dispose();
});

const openSessionPage = async (page: Page, token: string) => {
	const origin = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173';
	await page.context().addCookies([{ name: 'session', value: token, url: origin }]);
};

test('a song lands in the library it was added to when another tab switches library', async ({ page }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'switcher');
	const [first, second] = [await createLibrary(admin, owner), await createLibrary(admin, owner)];
	const { api, token } = await signIn(owner);
	const open = async (id: string) => expect((await api.post(apiUrl('/api/auth/switch-tenant'), { data: { tenantId: id } })).ok()).toBe(true);
	await open(first.id);
	await openSessionPage(page, token);
	const held = Promise.withResolvers<void>();
	await page.route('**/api/uploads/space*', async (route) => {
		await held.promise;
		await route.continue();
	});
	const title = `Steadfast ${Date.now()}`;
	await page.goto('/upload');
	await chooseFiles(page, [songFile({ name: 'steadfast.flac', frequency: 660, tags: { title } })]);
	await page.getByRole('button', { name: 'Add 1 song' }).click();
	await expect(page.getByText('Sending')).toBeVisible(converted);
	await open(second.id);
	held.resolve();
	await expect(page.getByText('Added', { exact: true })).toBeVisible(converted);
	const songsOf = async (id: string) => {
		await open(id);
		return ((await (await api.get(apiUrl('/api/tracks'))).json()) as { items: Track[] }).items;
	};
	expect(await songsOf(second.id)).toEqual([]);
	const [song] = await songsOf(first.id);
	expect(song).toMatchObject({ title });
	expect(song!.coverUrl).toBeTruthy();
	await api.dispose();
	await admin.dispose();
});

test('adding waits when the server asks for a pause', async ({ page }) => {
	await authenticatePage(page);
	let refusals = 2;
	await page.route('**/api/uploads/song*', (route) =>
		refusals-- > 0
			? route.fulfill({ status: 429, headers: { 'Retry-After': '1' }, json: { error: { code: 'rate_limited', message: 'Slow down' } } })
			: route.continue()
	);
	await page.goto('/upload');
	await chooseFiles(page, [songFile({ name: 'patient.flac', frequency: 680, tags: { title: `Patient ${Date.now()}` } })]);
	await page.getByRole('button', { name: 'Add 1 song' }).click();
	await expect(page.getByText('Added', { exact: true })).toBeVisible(converted);
	expect(refusals).toBeLessThan(0);
});

test.describe('after an update', () => {
	test.use({ serviceWorkers: 'block' });

	const converter = '**/assets/workers/worker-*.js';

	test('opening Add music fetches the new app when its converter is gone', async ({ page }) => {
		await authenticatePage(page);
		const documents: string[] = [];
		page.on('request', (request) => {
			if (request.isNavigationRequest()) documents.push(request.url());
		});
		await page.route(converter, (route) => (documents.length > 1 ? route.continue() : route.fulfill({ status: 404 })));
		await page.goto('/upload');
		await expect.poll(() => documents.length).toBe(2);
		await expect(page.getByText('Drop audio files here')).toBeVisible();
		await chooseFiles(page, [songFile({ name: 'fresh.flac', frequency: 720 })]);
		await expect(page.getByText('Ready')).toBeVisible(converted);
	});

	test('a converter that disappears later offers a reload', async ({ page }) => {
		await authenticatePage(page);
		await page.goto('/upload');
		await page.waitForLoadState('networkidle');
		await page.route(converter, (route) => route.fulfill({ status: 404 }));
		await chooseFiles(page, [songFile({ name: 'stale.flac', frequency: 730 })]);
		await expect(page.getByRole('alert')).toHaveText('The app was updated.', converted);
		await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();
	});
});

test('a script that no longer exists is missing, not the home page', async ({ request }) => {
	const origin = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173';
	expect((await request.get(`${origin}/assets/workers/worker-gone.js`)).status()).toBe(404);
	expect((await request.get(`${origin}/library/anything`)).status()).toBe(200);
});
