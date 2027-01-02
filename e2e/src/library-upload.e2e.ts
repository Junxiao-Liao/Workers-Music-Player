import { createHash } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { apiUrl, authenticatePage, createApiSession, defaultTenantId, libraryHeader, secondaryTenantId, uploadTrack, type Track } from './helpers/api';
import { createAccount, createLibrary, signIn } from './helpers/libraries';
import { coverFile, lyricsFile, songFile } from './helpers/song-files';
import { addMusicButton, chooseFiles, converted, dropFiles, openStrip, stripToggle, uploadRow, uploadRows, uploadStrip } from './helpers/uploading';

const songNamed = async (page: Page, title: string) => {
	const response = await page.request.get(apiUrl('/api/tracks'), { params: { q: title } });
	const { items } = (await response.json()) as { items: (Track & { contentType: string })[] };
	return items[0]!;
};

const holdRequests = async (page: Page, path: string) => {
	const held = Promise.withResolvers<void>();
	await page.route(path, async (route) => {
		await held.promise;
		await route.continue();
	});
	return held.resolve;
};

const openSessionPage = (page: Page, token: string) =>
	page.context().addCookies([{ name: 'session', value: token, url: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' }]);

const navigation = (page: Page) => page.getByRole('navigation', { name: 'Primary navigation' });

const notifications = (page: Page) => page.getByRole('region', { name: 'Notifications' });

const pdf = { name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('notes') };

test('chosen songs are added at once with their tags, covers and lyrics and can be played', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const tagged = `Tagged ${stamp}`;
	const plain = `Plain ${stamp}`;
	const taggedFile = songFile({ name: 'one.flac', frequency: 330, tags: { title: tagged, artist: 'Tag Artist', album: 'Tag Album', track: '4', date: '2011' } });

	await page.goto('/library');
	const chooser = page.waitForEvent('filechooser');
	await addMusicButton(page).click();
	const picker = await chooser;
	expect(picker.isMultiple()).toBe(true);
	await picker.setFiles([taggedFile, songFile({ name: `${plain}.flac`, frequency: 440 }), lyricsFile(`${plain}.lrc`, '[00:00.50]Matched line\n[00:01.50]Second line')]);
	await expect(stripToggle(page)).toContainText('Added 2 songs', converted);
	await openStrip(page);
	await expect(uploadRow(page, tagged)).toContainText('Tag Artist');
	await expect(uploadRow(page, tagged).locator('img')).toBeVisible();
	await expect(page.getByRole('row').filter({ hasText: tagged })).toBeVisible();

	const taggedSong = await songNamed(page, tagged);
	expect(taggedSong).toMatchObject({ album: 'Tag Album', trackNumber: 4, year: 2011, status: 'ready' });
	expect(taggedSong.coverUrl).toBeTruthy();
	expect((await songNamed(page, plain)).lyricsStatus).toBe('synced');

	await uploadStrip(page).getByRole('button', { name: 'Play now' }).click();
	await expect(page.getByRole('region', { name: 'Player' }).getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
	await expect(page.locator('audio')).toHaveJSProperty('paused', false);
	await expect(uploadStrip(page).getByRole('button', { name: 'Add to library' })).toHaveCount(0);

	await chooseFiles(page, [taggedFile]);
	await expect(stripToggle(page)).toContainText('Already in library', converted);
	await expect(uploadRows(page)).toHaveCount(1);
	await uploadStrip(page).getByRole('button', { name: 'Dismiss' }).click();
	await expect(uploadStrip(page)).toBeHidden();
});

test('three songs are sent at once and the rest wait their turn', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const waiting: (() => void)[] = [];
	let mostInFlight = 0;
	await page.route('**/api/uploads/song*', async (route) => {
		const { promise, resolve } = Promise.withResolvers<void>();
		waiting.push(resolve);
		mostInFlight = Math.max(mostInFlight, waiting.length);
		await promise;
		await route.continue();
	});
	await page.goto('/library');
	await chooseFiles(page, Array.from({ length: 5 }, (_, index) => songFile({ name: `lane-${index}.flac`, frequency: 300 + index * 20, seconds: 1, tags: { title: `Lane ${index} ${stamp}` } })));
	await openStrip(page);
	await expect(stripToggle(page)).toContainText('Adding 1 of 5');
	await expect(uploadStrip(page).getByRole('progressbar')).toBeVisible();
	await expect(uploadRows(page).filter({ hasText: 'Sending' })).toHaveCount(3, converted);
	await expect(uploadRows(page).filter({ hasText: 'Waiting' })).toHaveCount(2, converted);
	await expect.poll(() => waiting.length).toBe(3);
	waiting.shift()!();
	await expect(stripToggle(page)).toContainText('Adding 2 of 5', converted);
	await expect.poll(() => waiting.length).toBe(3);
	expect(mostInFlight).toBe(3);

	await chooseFiles(page, [songFile({ name: 'lane-5.flac', frequency: 900, seconds: 1, tags: { title: `Lane 5 ${stamp}` } })]);
	await expect(stripToggle(page)).toContainText('Adding 2 of 6');
	await expect
		.poll(async () => {
			waiting.splice(0).forEach((release) => release());
			return stripToggle(page).textContent();
		}, converted)
		.toContain('Added 6 songs');
});

test('identical files chosen together land once, even when the first fails', async ({ page }) => {
	await authenticatePage(page, 'member');
	const title = `Twin ${Date.now()}`;
	const original = songFile({ name: 'original.flac', frequency: 350, tags: { title } });
	const copy = { ...original, name: 'copy.flac' };
	let attempts = 0;
	let inFlight = 0;
	let mostInFlight = 0;
	await page.route('**/api/uploads/song*', async (route) => {
		attempts += 1;
		inFlight += 1;
		mostInFlight = Math.max(mostInFlight, inFlight);
		await new Promise((resolve) => setTimeout(resolve, 300));
		inFlight -= 1;
		await (attempts === 1 ? route.fulfill({ status: 422, json: { error: { code: 'invalid', message: 'No' } } }) : route.continue());
	});
	await page.goto('/library');
	await chooseFiles(page, [original, copy]);
	await expect(stripToggle(page)).toContainText('1 song not added', converted);
	await expect(stripToggle(page)).toContainText("Couldn't send this song.");
	await uploadStrip(page).getByRole('button', { name: 'Retry' }).click();
	await expect(stripToggle(page)).toContainText('Added 1 song', converted);
	await expect(stripToggle(page)).toContainText('1 already in library');
	expect({ attempts, mostInFlight }).toEqual({ attempts: 2, mostInFlight: 1 });
	const { items } = (await (await page.request.get(apiUrl('/api/tracks'), { params: { q: title } })).json()) as { items: Track[] };
	expect(items).toHaveLength(1);
});

test('a song from another library is added without sending it again', async ({ page }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'copier');
	const first = await createLibrary(admin, owner);
	const second = await createLibrary(admin, owner);
	const { api, token } = await signIn(owner);
	const file = songFile({ name: 'shared.flac', frequency: 520, tags: { title: 'Shared Song', artist: 'Shared Artist' } });
	const created = await api.post(apiUrl('/api/tracks'), {
		headers: libraryHeader(first.id),
		multipart: { file, title: 'Shared Song', artistNames: 'Shared Artist', originalSha256: createHash('sha256').update(file.buffer).digest('hex') }
	});
	expect(created.status(), await created.text()).toBe(201);
	const { id } = (await created.json()) as Track;
	const finalized = await api.post(apiUrl(`/api/tracks/${id}/finalize`), { headers: libraryHeader(first.id), data: { durationMs: 3000 } });
	expect(finalized.status(), await finalized.text()).toBe(200);

	await openSessionPage(page, token);
	const sent: string[] = [];
	page.on('request', (request) => {
		if (request.method() === 'POST') sent.push(new URL(request.url()).pathname);
	});
	await page.goto(`/libraries/${second.id}`);
	await chooseFiles(page, [file]);
	await expect(stripToggle(page)).toContainText('Added 1 song', converted);
	expect(sent).toContain('/api/uploads/reuse');
	expect(sent).not.toContain('/api/uploads/song');
	await openStrip(page);
	await uploadRow(page, 'Shared Song').getByRole('link').click();
	await expect(page.getByRole('heading', { name: 'Shared Song' })).toBeVisible();
	await expect(page.getByRole('main').locator('img').first()).toBeVisible();
	await api.dispose();
	await admin.dispose();
});

test('each failure says why in one line and can be retried', async ({ page }) => {
	await authenticatePage(page, 'member');
	const title = `Retried ${Date.now()}`;
	let answer: 'full' | 'offline' | 'normal' = 'full';
	await page.route('**/api/uploads/space*', (route) => {
		if (answer === 'full') return route.fulfill({ json: { fits: false } });
		return answer === 'offline' ? route.abort() : route.continue();
	});
	await page.goto('/library');
	await chooseFiles(page, [
		songFile({ name: 'retry.flac', frequency: 610, tags: { title } }),
		{ name: 'broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(4000, 7) }
	]);
	await expect(stripToggle(page)).toContainText('2 songs not added', converted);
	await openStrip(page);
	await expect(uploadRow(page, 'broken.mp3').getByRole('alert')).toHaveText('This file is damaged.');
	await expect(uploadRow(page, 'broken.mp3').getByRole('button', { name: 'Retry' })).toHaveCount(0);
	await uploadRow(page, 'broken.mp3').getByRole('button', { name: 'Remove' }).click();
	await expect(uploadRow(page, 'broken.mp3')).toHaveCount(0);
	await expect(uploadRow(page, title).getByRole('alert')).toHaveText('Not enough space.');
	answer = 'offline';
	await uploadRow(page, title).getByRole('button', { name: 'Retry' }).click();
	await expect(uploadRow(page, title).getByRole('alert')).toHaveText("Couldn't send this song.");
	answer = 'normal';
	await uploadRow(page, title).getByRole('button', { name: 'Retry' }).click();
	await expect(stripToggle(page)).toContainText('Added 1 song', converted);

	await chooseFiles(page, [pdf]);
	await expect(notifications(page)).toContainText("This file type isn't supported.");
	await chooseFiles(page, [songFile({ name: 'mixed.flac', frequency: 640 }), pdf]);
	await expect(notifications(page)).toContainText("1 file wasn't added.");
});

test('several failed songs are retried together and leave only when asked to', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	let full = true;
	await page.route('**/api/uploads/space*', (route) => (full ? route.fulfill({ json: { fits: false } }) : route.continue()));
	await page.goto('/library');
	await chooseFiles(page, [1, 2].map((index) => songFile({ name: `again-${index}.flac`, frequency: 600 + index * 15, seconds: 1, tags: { title: `Again ${index} ${stamp}` } })));
	await expect(stripToggle(page)).toContainText('2 songs not added', converted);
	await navigation(page).getByRole('link', { name: 'Libraries' }).click();
	await expect(navigation(page).getByRole('link', { name: 'Songs' }).getByRole('img', { name: '2 songs not added' })).toBeVisible();
	await navigation(page).getByRole('link', { name: 'Songs' }).click();
	full = false;
	await uploadStrip(page).getByRole('button', { name: 'Retry all' }).click();
	await expect(stripToggle(page)).toContainText('Added 2 songs', converted);
	await expect(page.getByRole('row').filter({ hasText: `Again 1 ${stamp}` })).toBeVisible();
	await uploadStrip(page).getByRole('button', { name: 'Dismiss' }).click();
	await expect(uploadStrip(page)).toBeHidden();

	await chooseFiles(page, [1, 2].map((index) => ({ name: `ruined-${index}.mp3`, mimeType: 'audio/mpeg', buffer: Buffer.alloc(4000, index) })));
	await expect(stripToggle(page)).toContainText('2 songs not added', converted);
	await expect(uploadStrip(page).getByRole('button', { name: 'Retry all' })).toHaveCount(0);
	await uploadStrip(page).getByRole('button', { name: 'Remove failed' }).click();
	await expect(uploadStrip(page)).toBeHidden();
});

test('dropped songs are added on other screens too and closing the page asks first', async ({ page }) => {
	await authenticatePage(page, 'member');
	const title = `Background ${Date.now()}`;
	const release = await holdRequests(page, '**/api/uploads/space*');
	await page.goto('/artists');
	const dropped = songFile({ name: 'dropped.flac', frequency: 700, tags: { title } });
	await dropFiles(page, [dropped], 'dragover');
	await expect(page.getByText('Drop audio files here')).toBeVisible();
	await dropFiles(page, [dropped], 'drop');
	await expect(page.getByText('Drop audio files here')).toBeHidden();
	await openStrip(page);
	await expect(uploadRow(page, title)).toContainText('Sending', converted);

	const question = page.waitForEvent('dialog');
	const reload = page.reload().catch(() => null);
	const dialog = await question;
	expect(dialog.type()).toBe('beforeunload');
	await dialog.dismiss();
	await reload;

	await page.getByRole('tab', { name: 'Songs' }).click();
	await expect(stripToggle(page)).toContainText('Adding 1 song');
	const songs = navigation(page).getByRole('link', { name: 'Songs' });
	await expect(songs.getByRole('img')).toHaveCount(0);
	await navigation(page).getByRole('link', { name: 'Search' }).click();
	await expect(songs.getByRole('img', { name: 'Adding 1 song' })).toBeVisible();
	await songs.click();
	await expect(stripToggle(page)).toContainText('Adding 1 song');
	await navigation(page).getByRole('link', { name: 'Libraries' }).click();
	release();
	await expect(page.getByText('1 song added.')).toBeVisible(converted);
	await expect(songs.getByRole('img')).toHaveCount(0);
	await notifications(page).getByRole('button', { name: 'Play now' }).click();
	await expect(page.getByRole('region', { name: 'Player' }).getByText(title)).toBeVisible();
	await songs.click();
	await expect(stripToggle(page)).toContainText('Added 1 song');
	await expect(page.getByRole('row').filter({ hasText: title })).toBeVisible();
});

test('a landed song is corrected while the rest are still being added', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const [first, second, corrected] = [`Quick ${stamp}`, `Slow ${stamp}`, `Corrected ${stamp}`];
	const held = Promise.withResolvers<void>();
	await page.route('**/api/uploads/song*', async (route) => {
		if (new URL(route.request().url()).searchParams.get('title') === second) await held.promise;
		await route.continue();
	});
	await page.goto('/library');
	await chooseFiles(page, [
		songFile({ name: 'quick.flac', frequency: 410, seconds: 1, tags: { title: first } }),
		songFile({ name: 'slow.flac', frequency: 420, seconds: 1, tags: { title: second } })
	]);
	await openStrip(page);
	await uploadRow(page, first).getByRole('link').click(converted);
	await expect(page.getByRole('heading', { name: first })).toBeVisible();
	await page.getByRole('button', { name: 'Edit', exact: true }).click();
	const form = page.getByRole('dialog', { name: 'Edit song' });
	await form.getByLabel('Title').fill(corrected);
	await form.getByLabel('Artists').fill('First Singer, Second Singer');
	await form.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('heading', { name: corrected })).toBeVisible();
	await expect(navigation(page).getByRole('img', { name: 'Adding 1 song' })).toBeVisible();

	await navigation(page).getByRole('link', { name: 'Songs' }).click();
	await expect(stripToggle(page)).toContainText('Adding 2 of 2');
	await openStrip(page);
	await expect(uploadRow(page, corrected)).toContainText('First Singer, Second Singer');
	held.resolve();
	await expect(stripToggle(page)).toContainText('Added 2 songs', converted);
	expect((await songNamed(page, corrected)).artists.map(({ name }) => name)).toEqual(['First Singer', 'Second Singer']);
});

test('lyrics chosen later reach a song that is waiting, being sent or already added', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const title = `Late ${stamp}`;
	const release = await holdRequests(page, '**/api/uploads/song*');
	await page.goto('/library');
	await chooseFiles(page, [songFile({ name: 'late.flac', frequency: 540, seconds: 20, tags: { title } })]);
	await openStrip(page);
	await expect(uploadRow(page, title)).toContainText('Sending', converted);
	await chooseFiles(page, [lyricsFile('late.lrc', '[00:00.00]Sent too late')]);
	await expect(notifications(page)).toContainText(`Lyrics added to ${title}.`);
	release();
	await expect(stripToggle(page)).toContainText('Added 1 song', converted);
	const savedLyrics = async () => {
		const { id } = await songNamed(page, title);
		return ((await (await page.request.get(apiUrl(`/api/tracks/${id}`))).json()) as Track).lyricsLrc;
	};
	await expect.poll(savedLyrics).toContain('Sent too late');

	await uploadStrip(page).getByRole('button', { name: 'Play now' }).click();
	const player = page.getByRole('region', { name: 'Player' });
	await expect(player.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
	await uploadStrip(page).getByRole('button', { name: 'Dismiss' }).click();
	await expect(uploadStrip(page)).toBeHidden();
	await chooseFiles(page, [lyricsFile('late.lrc', '[00:00.00]Chosen last of all')]);
	await expect.poll(savedLyrics).toContain('Chosen last of all');
	await page.getByRole('button', { name: title, exact: true }).first().waitFor();
	await page.getByRole('row').filter({ hasText: title }).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: 'Details' }).click();
	await expect(page.getByText('Chosen last of all').first()).toBeVisible();

	await navigation(page).getByRole('link', { name: 'Songs' }).click();
	await chooseFiles(page, [lyricsFile('nobody.lrc', '[00:00.00]Nobody')]);
	await expect(notifications(page)).toContainText('No song matches nobody.lrc.');
});

test('old Add music links open Songs', async ({ page }) => {
	await authenticatePage(page, 'member');
	await page.goto('/upload');
	await expect(page).toHaveURL(/\/library$/);
	await expect(addMusicButton(page)).toBeVisible();
});

test('a song can be corrected, deleted and brought back', async ({ page }) => {
	await authenticatePage(page, 'member');
	const stamp = Date.now();
	const renamed = `Detail Renamed ${stamp}`;
	const track = await uploadTrack(page.request, {
		title: `Detail Original ${stamp}`,
		artist: 'Original, The Artist',
		album: 'Original Album',
		lyricsLrc: '[00:01.00]first line\n[00:02.00]second line'
	}, defaultTenantId);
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
	const { id } = await uploadTrack(admin, { title: `Cover Rules ${Date.now()}` }, defaultTenantId);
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

const titlesIn = async (api: APIRequestContext, libraryId: string) => {
	const { items } = (await (await api.get(apiUrl('/api/tracks'), { params: { libraryId } })).json()) as { items: Track[] };
	return items.map(({ title }) => title).sort();
};

test('someone with several libraries chooses where songs go, and the choice is remembered', async ({ page }) => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'chooser');
	const [first, second] = [await createLibrary(admin, owner), await createLibrary(admin, owner)];
	await admin.dispose();
	const { api, token } = await signIn(owner);
	await openSessionPage(page, token);
	const stamp = Date.now();
	const [chosen, next] = [`Chosen ${stamp}`, `Next ${stamp}`];
	const chosenFile = songFile({ name: 'chosen.flac', frequency: 810, seconds: 1, tags: { title: chosen } });
	const dialog = page.getByRole('dialog', { name: 'Add music' });
	const library = dialog.getByRole('combobox', { name: 'Library' });

	await page.goto('/');
	await chooseFiles(page, [chosenFile]);
	await expect(dialog).toBeVisible();
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog).toBeHidden();
	await expect(uploadStrip(page)).toBeHidden();
	expect(await titlesIn(api, second.id)).toEqual([]);

	await chooseFiles(page, [chosenFile]);
	await library.click();
	await expect(page.getByRole('option')).toHaveCount(2);
	await page.getByRole('option', { name: second.name }).click();
	await dialog.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(page).toHaveURL(/\/library$/);
	await expect(stripToggle(page)).toContainText('Added 1 song', converted);
	await expect(stripToggle(page)).toContainText(second.name);

	await page.goto('/artists');
	await dropFiles(page, [songFile({ name: 'next.flac', frequency: 830, seconds: 1, tags: { title: next } })], 'drop');
	await expect(library).toContainText(second.name);
	await dialog.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(stripToggle(page)).toContainText('Added 1 song', converted);
	expect(await titlesIn(api, second.id)).toEqual([chosen, next]);
	expect(await titlesIn(api, first.id)).toEqual([]);

	await page.goto(`/libraries/${first.id}`);
	await chooseFiles(page, [chosenFile, songFile({ name: 'direct.flac', frequency: 850, seconds: 1, tags: { title: `Direct ${stamp}` } })]);
	await expect(stripToggle(page)).toContainText('Added 2 songs', converted);
	await expect(dialog).toHaveCount(0);
	await expect(page).toHaveURL(new RegExp(`/libraries/${first.id}$`));
	expect(await titlesIn(api, first.id)).toEqual([chosen, `Direct ${stamp}`]);
	await uploadStrip(page).getByRole('button', { name: 'Add to library' }).click();
	await page.getByRole('dialog', { name: 'Add to library' }).getByRole('button', { name: second.name }).click();
	await expect(page.getByText(`Added 1 to ${second.name}. 1 already there.`)).toBeVisible();
	expect(await titlesIn(api, second.id)).toEqual([chosen, `Direct ${stamp}`, next]);
	await api.dispose();
});

test('a listener is never offered to add songs to a library they cannot edit', async ({ page }) => {
	await authenticatePage(page, 'member');
	await page.goto(`/libraries/${secondaryTenantId}`);
	await expect(page.getByRole('heading', { name: 'Secondary', level: 1 })).toBeVisible();
	await expect(addMusicButton(page)).toHaveCount(0);
	await dropFiles(page, [pdf], 'dragover');
	await expect(page.getByText('Drop audio files here')).toHaveCount(0);
});

test('adding waits when the server asks for a pause', async ({ page }) => {
	await authenticatePage(page, 'member');
	let refusals = 2;
	await page.route('**/api/uploads/song*', (route) =>
		refusals-- > 0
			? route.fulfill({ status: 429, headers: { 'Retry-After': '1' }, json: { error: { code: 'rate_limited', message: 'Slow down' } } })
			: route.continue()
	);
	await page.goto('/library');
	await chooseFiles(page, [songFile({ name: 'patient.flac', frequency: 680, tags: { title: `Patient ${Date.now()}` } })]);
	await expect(stripToggle(page)).toContainText('Added 1 song', converted);
	expect(refusals).toBeLessThan(0);
});

test.describe('after an update', () => {
	test.use({ serviceWorkers: 'block' });

	const converter = '**/assets/workers/worker-*.js';

	test('opening Songs fetches the new app when its converter is gone', async ({ page }) => {
		await authenticatePage(page, 'member');
		const documents: string[] = [];
		page.on('request', (request) => {
			if (request.isNavigationRequest()) documents.push(request.url());
		});
		await page.route(converter, (route) => (documents.length > 1 ? route.continue() : route.fulfill({ status: 404 })));
		await page.goto('/library');
		await expect.poll(() => documents.length).toBe(2);
		await expect(addMusicButton(page)).toBeVisible();
		await chooseFiles(page, [songFile({ name: 'fresh.flac', frequency: 720 })]);
		await expect(stripToggle(page)).toContainText('Added 1 song', converted);
	});

	test('a converter that disappears later offers a reload', async ({ page }) => {
		await authenticatePage(page, 'member');
		await page.goto('/library');
		await page.waitForLoadState('networkidle');
		await page.route(converter, (route) => route.fulfill({ status: 404 }));
		await chooseFiles(page, [songFile({ name: 'stale.flac', frequency: 730 })]);
		await expect(stripToggle(page)).toContainText('The app was updated.', converted);
		await expect(uploadStrip(page).getByRole('button', { name: 'Reload' })).toBeVisible();
	});

	test('playing music is never interrupted to fetch the new app', async ({ page }) => {
		await authenticatePage(page, 'member');
		const title = `Undisturbed ${Date.now()}`;
		await uploadTrack(page.request, { title, seconds: 30 }, defaultTenantId);
		await page.reload();
		await page.getByRole('button', { name: title }).click();
		await expect(page.locator('audio')).toHaveJSProperty('paused', false);
		await page.route(converter, (route) => route.fulfill({ status: 404 }));
		await navigation(page).getByRole('link', { name: 'Songs' }).click();
		await expect(page.getByRole('row').filter({ hasText: title })).toBeVisible();
		await page.waitForLoadState('networkidle');
		await expect(page.locator('audio')).toHaveJSProperty('paused', false);
	});
});

test('a script that no longer exists is missing, not the home page', async ({ request }) => {
	const origin = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173';
	expect((await request.get(`${origin}/assets/workers/worker-gone.js`)).status()).toBe(404);
	expect((await request.get(`${origin}/library/anything`)).status()).toBe(200);
});
