import { createHash } from 'node:crypto';
import { expect, test, type APIRequestContext, type APIResponse } from '@playwright/test';
import { createWav, e2ePassword, libraryHeader } from './helpers/api';
import { addSongsToLibrary, bodyOf, getLibrary, uniqueName, type Account, type Library, type Role } from './helpers/libraries';
import { startStorageServer, type StorageServer } from './helpers/storage-server';

const LIMIT_BYTES = 1_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const LEFTOVER_COUNT = 520;
const LEFTOVER_KEY = 'audio/zz-leftover.mp3';

type Song = { id: string; tenantId: string; libraryName: string; title: string; status: string; durationMs: number | null; coverUrl: string | null; contentType: string; artists: { id: string; name: string }[] };
type Named = { id: string; name: string; isDeleted: boolean };
type Summary = {
	usedBytes: number;
	limitBytes: number;
	songCount: number;
	trashCount: number;
	unassignedBytes: number;
	libraries: (Named & { songCount: number; usedBytes: number })[];
	largestSongs: { id: string; title: string; artistNames: string[]; library: Named; sizeBytes: number }[];
};
type Activity = { kind: string; username: string | null; library: Named | null; trackId: string | null; title: string | null; sizeBytes: number | null; reason: string | null };
type Trashed = { id: string; title: string; artistNames: string[]; library: Named; sizeBytes: number; deletedAt: string; purgeAt: string };
type Page<TItem> = { items: TItem[]; nextCursor: string | null };
type Upload = { title: string; audio: Buffer; originalSha256?: string; cover?: Buffer; mimeType?: string };

const leftoverAudio = createWav(0.5, 150);

let server: StorageServer;
let admin: APIRequestContext;
let frequency = 200;

const sha256 = (content: Buffer | string) => createHash('sha256').update(content).digest('hex');
const nextAudio = (bytes = 8000) => createWav((bytes - 44) / 16000, (frequency += 7));
const png = (label: string, bytes = 500) => Buffer.concat([Buffer.from(label), Buffer.alloc(bytes, 1)]);
const daysAhead = (days: number) => new Date(Date.now() + days * DAY_MS);

const post = (api: APIRequestContext, library: Library, { title, audio, originalSha256, cover, mimeType = 'audio/wav' }: Upload) =>
	api.post('/api/tracks', {
		headers: libraryHeader(library.id),
		multipart: {
			file: { name: `${title}.wav`, mimeType, buffer: audio },
			title,
			artistNames: 'Storage Artist',
			...(originalSha256 ? { originalSha256 } : {}),
			...(cover ? { cover: { name: 'cover.png', mimeType: 'image/png', buffer: cover } } : {})
		}
	});

const finalize = async (api: APIRequestContext, library: Library, id: string) =>
	bodyOf<Song>(await api.post(`/api/tracks/${id}/finalize`, { headers: libraryHeader(library.id), data: { durationMs: 1000 } }), 200);

const upload = async (api: APIRequestContext, library: Library, input: Upload) =>
	finalize(api, library, (await bodyOf<Song>(await post(api, library, input), 201)).id);

const expectError = async (response: APIResponse, status: number, code: string) =>
	expect((await bodyOf<{ error: { code: string } }>(response, status)).error.code).toBe(code);

const summaryOf = async () => bodyOf<Summary>(await admin.get('/api/admin/storage'), 200);
const activityOf = async (library: Library) =>
	(await bodyOf<Page<Activity>>(await admin.get('/api/admin/storage/activity?limit=100'), 200)).items.filter((entry) => entry.library?.id === library.id);
const trashOf = async (library: Library) =>
	(await bodyOf<Page<Trashed>>(await admin.get('/api/admin/storage/trash?limit=100'), 200)).items.filter((song) => song.library.id === library.id);
const remove = async (api: APIRequestContext, id: string) => expect((await api.delete(`/api/tracks/${id}`)).status()).toBe(204);
const deleteNow = async (id: string) =>
	(await bodyOf<{ freedBytes: number }>(await admin.delete(`/api/admin/storage/trash/${id}`), 200)).freedBytes;
const discard = async (api: APIRequestContext, id: string) => {
	await remove(api, id);
	return deleteNow(id);
};
const duplicateOf = async (api: APIRequestContext, library: Library, originalSha256: string) =>
	bodyOf<{ inLibrary: { trackId: string; title: string } | null; reusable: { durationMs: number; sizeBytes: number } | null }>(
		await api.get(`/api/uploads/duplicate?originalSha256=${originalSha256}`, { headers: libraryHeader(library.id) }),
		200
	);

const createAccount = async (label: string) =>
	bodyOf<Account>(await admin.post('/api/admin/users', { data: { username: uniqueName(label), password: e2ePassword } }), 201);

const createLibrary = async (owner: Account, members: { userId: string; role: Role }[] = []) =>
	(await bodyOf<{ tenant: Library }>(
		await admin.post('/api/admin/tenants', { data: { name: uniqueName('storage'), ownerUserId: owner.id, members } }),
		201
	)).tenant;

const signIn = async ({ username }: Account) => {
	const response = await fetch(`${server.origin}/api/auth/signin`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ username, password: e2ePassword })
	});
	expect(response.status).toBe(200);
	return server.withToken(/session=([^;]+)/.exec(response.headers.get('set-cookie') ?? '')![1]!);
};

const createEditor = async () => {
	const account = await createAccount('editor');
	const library = await createLibrary(account);
	return { account, library, api: await signIn(account) };
};

test.beforeAll(async () => {
	test.setTimeout(180_000);
	server = await startStorageServer({
		limitBytes: LIMIT_BYTES,
		prepare: async ({ R2 }) => {
			await R2.put(LEFTOVER_KEY, 'leftover');
			await R2.put(`audio/${sha256(leftoverAudio)}.wav`, leftoverAudio);
			await Promise.all(
				Array.from({ length: LEFTOVER_COUNT - 1 }, (_, index) => R2.put(`audio/leftover-${String(index).padStart(4, '0')}.mp3`, 'leftover'))
			);
		}
	});
	admin = await server.as('admin');
});

test.afterAll(async () => {
	await admin?.dispose();
	await server?.close();
});

test('simultaneous uploads never pass the limit and refusals hold no space', async () => {
	const { api, account, library } = await createEditor();
	const headers = libraryHeader(library.id);
	const before = await summaryOf();
	expect(before.limitBytes).toBe(LIMIT_BYTES);
	const remaining = LIMIT_BYTES - before.usedBytes;
	const large = Math.floor((remaining * 0.6) / 2) * 2;

	expect(await bodyOf(await api.get(`/api/uploads/space?sizeBytes=${remaining}`, { headers }), 200)).toEqual({ fits: true });
	expect(await bodyOf(await api.get(`/api/uploads/space?sizeBytes=${remaining + 2_000}`, { headers }), 200)).toEqual({ fits: false });

	const rivals = Array.from({ length: 4 }, (_, index) => ({ title: `Rival ${index}`, audio: nextAudio(large) }));
	const responses = await Promise.all(rivals.map((rival) => post(api, library, rival)));
	expect(responses.map((response) => response.status()).sort()).toEqual([201, 507, 507, 507]);
	for (const refused of responses.filter((response) => response.status() === 507)) await expectError(refused, 507, 'not_enough_space');
	const accepted = await finalize(api, library, (await bodyOf<Song>(responses.find((response) => response.status() === 201)!, 201)).id);
	const acceptedBytes = rivals.find(({ title }) => title === accepted.title)!.audio.length;
	expect((await summaryOf()).usedBytes).toBe(before.usedBytes + acceptedBytes);

	const left = LIMIT_BYTES - before.usedBytes - acceptedBytes;
	await expectError(await post(api, library, { title: 'Cover too large', audio: nextAudio(8000), cover: png('huge', left) }), 507, 'not_enough_space');
	expect((await summaryOf()).usedBytes).toBe(before.usedBytes + acceptedBytes);

	const log = await activityOf(library);
	expect(log.filter(({ kind }) => kind === 'failure')).toHaveLength(4);
	expect(log.find(({ title }) => title === 'Cover too large')).toMatchObject({ kind: 'failure', username: account.username, reason: 'not_enough_space', sizeBytes: 8000 });
	expect(await discard(api, accepted.id)).toBe(acceptedBytes);
	expect((await summaryOf()).usedBytes).toBe(before.usedBytes);
	await api.dispose();
});

test('a full store reveals nothing about files in other libraries', async () => {
	const [holder, stranger] = [await createEditor(), await createEditor()];
	const shared = nextAudio(9000);
	const song = await upload(holder.api, holder.library, { title: 'Private', audio: shared });
	const filler = await upload(holder.api, holder.library, { title: 'Filler', audio: nextAudio(Math.floor((LIMIT_BYTES - (await summaryOf()).usedBytes - 1000) / 2) * 2) });

	await expectError(await post(stranger.api, stranger.library, { title: 'Probe', audio: shared }), 507, 'not_enough_space');
	const again = await upload(holder.api, holder.library, { title: 'Private again', audio: shared });

	expect(await discard(holder.api, song.id)).toBe(0);
	expect(await discard(holder.api, again.id)).toBe(shared.length);
	await discard(holder.api, filler.id);
	await Promise.all([holder.api.dispose(), stranger.api.dispose()]);
});

test('a song is reused only between libraries the person can edit', async () => {
	const { api, account, library } = await createEditor();
	const second = await createLibrary(account);
	const listener = await createAccount('listener');
	const listenerHome = await createLibrary(listener);
	const listenerAccess = await admin.post(`/api/admin/tenants/${library.id}/members`, { data: { userId: listener.id, role: 'viewer' } });
	expect(listenerAccess.status()).toBe(201);
	const originalSha256 = sha256(`original-${crypto.randomUUID()}`);
	const audio = nextAudio(12000);
	const cover = png('shared-cover');
	const source = await upload(api, library, { title: 'Shared', audio, originalSha256, cover, mimeType: 'audio/mp4; codecs=opus' });
	expect(source.contentType).toBe('audio/mp4');

	expect(await duplicateOf(api, library, originalSha256)).toEqual({ inLibrary: { trackId: source.id, title: 'Shared' }, reusable: null });
	await expectError(await api.post('/api/uploads/reuse', { headers: libraryHeader(library.id), data: { originalSha256 } }), 409, 'already_in_library');

	const listenerApi = await signIn(listener);
	expect(await duplicateOf(listenerApi, listenerHome, originalSha256)).toEqual({ inLibrary: null, reusable: null });
	expect(await duplicateOf(listenerApi, listenerHome, sha256(audio))).toEqual({ inLibrary: null, reusable: null });
	await expectError(await listenerApi.post('/api/uploads/reuse', { headers: libraryHeader(listenerHome.id), data: { originalSha256 } }), 404, 'track_not_found');
	await expectError(await listenerApi.get(`/api/uploads/duplicate?originalSha256=${originalSha256}`, { headers: libraryHeader(library.id) }), 403, 'insufficient_role');
	await expectError(await listenerApi.get('/api/uploads/space?sizeBytes=1', { headers: libraryHeader(library.id) }), 403, 'insufficient_role');

	const usedBefore = (await summaryOf()).usedBytes;
	expect(await duplicateOf(api, second, originalSha256)).toEqual({ inLibrary: null, reusable: { durationMs: 1000, sizeBytes: audio.length } });
	expect(await duplicateOf(api, second, sha256(audio))).toMatchObject({ reusable: { sizeBytes: audio.length } });
	const pending = await bodyOf<Song>(await api.post('/api/uploads/reuse', { headers: libraryHeader(second.id), data: { originalSha256, title: 'Reused' } }), 201);
	expect(pending).toMatchObject({ title: 'Reused', status: 'pending', durationMs: 1000 });
	const reused = await finalize(api, second, pending.id);
	expect((await summaryOf()).usedBytes).toBe(usedBefore);
	expect(await (await api.get(`/api/tracks/${reused.id}/stream`)).body()).toEqual(audio);
	expect(await (await api.get(reused.coverUrl!)).body()).toEqual(cover);
	expect((await duplicateOf(api, second, originalSha256)).inLibrary?.trackId).toBe(reused.id);

	await expectError(await api.get('/api/uploads/duplicate?originalSha256=nonsense', { headers: libraryHeader(second.id) }), 400, 'validation_failed');
	await expectError(await post(api, second, { title: 'Bad hash', audio: nextAudio(), originalSha256: 'nonsense' }), 400, 'validation_failed');

	const summary = await summaryOf();
	for (const { id } of [library, second]) {
		expect(summary.libraries.find((entry) => entry.id === id)).toMatchObject({ songCount: 1, usedBytes: audio.length + cover.length });
	}
	expect(summary.largestSongs.find(({ id }) => id === reused.id)).toMatchObject({ artistNames: ['Storage Artist'], library: { id: second.id }, sizeBytes: audio.length });

	await remove(api, reused.id);
	expect(await discard(api, source.id)).toBe(0);
	expect((await admin.post(`/api/admin/storage/trash/${reused.id}/restore`)).status()).toBe(204);
	expect(await (await api.get(`/api/tracks/${reused.id}/stream`)).body()).toEqual(audio);
	expect(await discard(api, reused.id)).toBe(audio.length + cover.length);
	await Promise.all([api.dispose(), listenerApi.dispose()]);
});

test('a deleted song comes back to its library and queue', async () => {
	const { api, account, library } = await createEditor();
	const outsider = await createEditor();
	const listener = await createAccount('listener');
	await admin.post(`/api/admin/tenants/${library.id}/members`, { data: { userId: listener.id, role: 'viewer' } });
	const listenerApi = await signIn(listener);
	const songs = [];
	for (const title of ['First', 'Second', 'Third']) songs.push(await upload(api, library, { title, audio: nextAudio() }));
	const [, second] = songs as [Song, Song, Song];
	const trackIds = songs.map(({ id }) => id);
	expect((await api.post('/api/queue/items', { data: { trackIds } })).ok()).toBe(true);
	const libraryTitles = async () =>
		(await bodyOf<{ items: Song[] }>(await api.get(`/api/tracks?libraryId=${library.id}&sort=createdAt:asc`), 200)).items.map(({ title }) => title);
	const queueTitles = async () =>
		(await bodyOf<{ items: { track: Song }[] }>(await api.get('/api/queue'), 200)).items.map(({ track }) => track.title);

	await remove(api, second.id);
	expect(await libraryTitles()).toEqual(['First', 'Third']);
	expect((await getLibrary(api, library.id)).trackCount).toBe(2);
	expect(await queueTitles()).toEqual(['First', 'Third']);
	expect((await api.get(`/api/tracks/${second.id}/stream`)).status()).toBe(404);
	const [trashed] = await trashOf(library);
	expect(trashed).toMatchObject({ id: second.id, title: 'Second', artistNames: ['Storage Artist'], library: { name: library.name, isDeleted: false } });
	expect(Date.parse(trashed!.purgeAt) - Date.parse(trashed!.deletedAt)).toBe(30 * DAY_MS);

	await expectError(await listenerApi.post(`/api/tracks/${second.id}/restore`), 403, 'insufficient_role');
	await expectError(await outsider.api.post(`/api/tracks/${second.id}/restore`), 404, 'track_not_found');
	expect((await api.post(`/api/tracks/${second.id}/restore`)).status()).toBe(204);
	await expectError(await api.post(`/api/tracks/${second.id}/restore`), 404, 'track_not_found');
	await expectError(await admin.delete(`/api/admin/storage/trash/${second.id}`), 404, 'track_not_found');
	expect(await libraryTitles()).toEqual(['First', 'Second', 'Third']);
	expect((await getLibrary(api, library.id)).trackCount).toBe(3);
	expect(await queueTitles()).toEqual(['First', 'Second', 'Third']);
	expect(await trashOf(library)).toEqual([]);

	expect(await discard(api, second.id)).toBe(8000);
	expect(await libraryTitles()).toEqual(['First', 'Third']);
	await expectError(await api.post(`/api/tracks/${second.id}/restore`), 404, 'track_not_found');
	expect((await activityOf(library)).slice(0, 4).map(({ kind, username }) => [kind, username])).toEqual([
		['purge', 'admin'],
		['delete', account.username],
		['restore', account.username],
		['delete', account.username]
	]);

	expect((await admin.delete(`/api/admin/tenants/${library.id}`)).status()).toBe(204);
	expect(await trashOf(library)).toHaveLength(2);
	expect((await trashOf(library))[0]!.library.isDeleted).toBe(true);
	await expectError(await admin.post(`/api/admin/storage/trash/${songs[0]!.id}/restore`), 409, 'library_deleted');
	await Promise.all([api.dispose(), outsider.api.dispose(), listenerApi.dispose()]);
});

test('only admins see storage, and its lists are paged', async () => {
	const { api, library } = await createEditor();
	for (const url of ['/api/admin/storage', '/api/admin/storage/activity', '/api/admin/storage/trash']) {
		await expectError(await api.get(url), 403, 'admin_required');
	}
	await expectError(await api.post('/api/admin/storage/trash/anything/restore'), 403, 'admin_required');
	await expectError(await api.delete('/api/admin/storage/trash/anything'), 403, 'admin_required');

	for (const title of ['One', 'Two', 'Three']) await remove(api, (await upload(api, library, { title, audio: nextAudio() })).id);
	for (const list of ['activity', 'trash']) {
		const idsOf = async (query: string) => {
			const page = await bodyOf<Page<{ id: string }>>(await admin.get(`/api/admin/storage/${list}?${query}`), 200);
			return { ids: page.items.map(({ id }) => id), next: page.nextCursor };
		};
		const all = await idsOf('limit=5');
		const first = await idsOf('limit=2');
		const rest = await idsOf(`limit=3&cursor=${encodeURIComponent(first.next!)}`);
		expect([...first.ids, ...rest.ids]).toEqual(all.ids);
		await expectError(await admin.get(`/api/admin/storage/${list}?cursor=broken`), 400, 'validation_failed');
	}
	await api.dispose();
});

test('the daily job counts unknown files, clears expired data and keeps what it did not record', async () => {
	const { api, library } = await createEditor();
	const kept = await upload(api, library, { title: 'Kept', audio: nextAudio(), cover: png('kept') });
	const trashed = await upload(api, library, { title: 'Expired', audio: nextAudio(), cover: png('kept') });
	const unfinished = await bodyOf<Song>(await post(api, library, { title: 'Unfinished', audio: nextAudio() }), 201);
	await remove(api, trashed.id);
	const abandonedKey = 'audio/abandoned.mp3';
	const interruptedKey = 'audio/interrupted.mp3';
	const now = Math.floor(Date.now() / 1000);
	await server.inspect(async ({ DB, R2 }) => {
		await R2.put(abandonedKey, 'abandoned');
		await R2.put(interruptedKey, 'interrupted');
		const insert = DB.prepare(
			"insert into stored_objects (key, kind, size_bytes, state, origin, created_at, updated_at) values (?, 'audio', 9, ?, 'recorded', ?, ?)"
		);
		await insert.bind(abandonedKey, 'reserved', now, now).run();
		await insert.bind(interruptedKey, 'deleting', now, now).run();
		await DB.prepare('insert into storage_claims (id, object_key, created_at) values (?, ?, ?)').bind('claim_stale', abandonedKey, now).run();
	});

	const before = await summaryOf();
	expect(await server.runDailyJob(new Date())).toBe(200);
	expect(await server.runDailyJob(new Date())).toBe(200);
	const counted = await summaryOf();
	expect(counted.usedBytes).toBeGreaterThanOrEqual(before.usedBytes + LEFTOVER_COUNT * 'leftover'.length);
	expect(counted.unassignedBytes).toBeGreaterThanOrEqual(LEFTOVER_COUNT * 'leftover'.length);
	expect((await trashOf(library)).map(({ id }) => id)).toEqual([trashed.id]);
	expect((await api.get(`/api/tracks/${unfinished.id}`)).status()).toBe(200);

	const recovered = await upload(api, library, { title: 'Recovered', audio: leftoverAudio });
	expect((await summaryOf()).usedBytes).toBe(counted.usedBytes);
	expect(await discard(api, recovered.id)).toBe(leftoverAudio.length);

	expect(await server.runDailyJob(daysAhead(2))).toBe(200);
	expect((await api.get(`/api/tracks/${unfinished.id}`)).status()).toBe(404);
	expect((await trashOf(library)).map(({ id }) => id)).toEqual([trashed.id]);
	expect((await activityOf(library)).find(({ title }) => title === 'Unfinished')).toMatchObject({ kind: 'purge', username: null, reason: 'upload_unfinished' });

	expect(await server.runDailyJob(daysAhead(29))).toBe(200);
	expect(await trashOf(library)).toHaveLength(1);
	for (const _ of [1, 2]) expect(await server.runDailyJob(daysAhead(31))).toBe(200);
	expect(await trashOf(library)).toEqual([]);
	expect((await activityOf(library)).map(({ title, reason }) => ({ title, reason }))).toEqual([
		{ title: 'Expired', reason: 'trash_expired' },
		{ title: 'Unfinished', reason: 'upload_unfinished' }
	]);

	expect((await api.get(`/api/tracks/${kept.id}/stream`)).status()).toBe(200);
	expect(await (await api.get(kept.coverUrl!)).body()).toEqual(png('kept'));
	const stored = await server.inspect(async ({ DB, R2 }) => {
		const isStored = async (key: string) => (await R2.head(key)) !== null;
		const leftover = await isStored(LEFTOVER_KEY);
		await R2.delete(LEFTOVER_KEY);
		const { results } = await DB.prepare('select key, size_bytes as size from stored_objects').all<{ key: string; size: number }>();
		const sizes = await Promise.all(results.map(async ({ key, size }) => ({ size, actual: (await R2.head(key))?.size })));
		return { leftover, abandoned: await isStored(abandonedKey), interrupted: await isStored(interruptedKey), results, sizes };
	});
	expect(stored.leftover).toBe(true);
	expect(stored.abandoned).toBe(false);
	expect(stored.interrupted).toBe(false);
	expect(stored.sizes.filter(({ size, actual }) => size !== actual)).toHaveLength(1);
	const counts = await summaryOf();
	expect(counts.usedBytes).toBe(stored.results.reduce((total, { size }) => total + size, 0));

	for (const _ of [1, 2]) expect(await server.runDailyJob(daysAhead(32))).toBe(200);
	expect((await summaryOf()).usedBytes).toBe(counts.usedBytes - 'leftover'.length);
	await api.dispose();
});

const sendSong = (api: APIRequestContext, library: Library, { title, audio, sha256: declared = sha256(audio) }: Pick<Upload, 'title' | 'audio'> & { sha256?: string }) =>
	api.post(`/api/uploads/song?${new URLSearchParams({ title, artistNames: 'Storage Artist', album: 'Sent Album', sha256: declared, originalSha256: sha256(`original ${title}`) })}`, {
		headers: { 'Content-Type': 'audio/wav', ...libraryHeader(library.id) },
		data: audio
	});

test('a song sent as one stream arrives intact or not at all', async () => {
	const { api, library } = await createEditor();
	const audio = nextAudio(12_000);
	const before = (await summaryOf()).usedBytes;
	await expectError(await sendSong(api, library, { title: 'Damaged', audio, sha256: sha256('something else') }), 400, 'upload_damaged');
	expect((await summaryOf()).usedBytes).toBe(before);

	const pending = await bodyOf<Song>(await sendSong(api, library, { title: 'Sent', audio }), 201);
	const song = await finalize(api, library, pending.id);
	expect(song).toMatchObject({ title: 'Sent', contentType: 'audio/wav' });
	expect(await (await api.get(`/api/tracks/${song.id}/stream`)).body()).toEqual(audio);
	expect((await summaryOf()).usedBytes).toBe(before + audio.length);
	await discard(api, song.id);
	await api.dispose();
});

test('free space changes the same way whether or not another library holds the file', async () => {
	const [holder, stranger] = [await createEditor(), await createEditor()];
	const shared = nextAudio(16_000);
	await upload(holder.api, holder.library, { title: 'Held', audio: shared });
	const recount = async (days: number) => {
		for (const _ of [1, 2]) expect(await server.runDailyJob(daysAhead(days))).toBe(200);
	};
	await recount(40);
	const before = (await summaryOf()).usedBytes;

	const guess = Buffer.from(shared);
	guess.writeInt16LE(1, 100);
	await expectError(await sendSong(stranger.api, stranger.library, { title: 'Guess', audio: guess, sha256: sha256(shared) }), 400, 'upload_damaged');
	expect((await summaryOf()).usedBytes).toBe(before);

	const song = await finalize(stranger.api, stranger.library, (await bodyOf<Song>(await sendSong(stranger.api, stranger.library, { title: 'Also held', audio: shared }), 201)).id);
	expect((await summaryOf()).usedBytes).toBe(before + shared.length);
	expect(await (await stranger.api.get(`/api/tracks/${song.id}/stream`)).body()).toEqual(shared);
	await recount(41);
	expect((await summaryOf()).usedBytes).toBe(before);
	await Promise.all([holder.api.dispose(), stranger.api.dispose()]);
});

test('a reused song keeps the album only when none is given', async () => {
	const { api, account, library } = await createEditor();
	const originalSha256 = sha256(`album ${crypto.randomUUID()}`);
	const source = await bodyOf<Song>(
		await api.post('/api/tracks', {
			headers: libraryHeader(library.id),
			multipart: { file: { name: 'album.wav', mimeType: 'audio/wav', buffer: nextAudio() }, title: 'With album', artistNames: 'Storage Artist', album: 'First Album', originalSha256 }
		}),
		201
	);
	await finalize(api, library, source.id);
	for (const [album, expected] of [[undefined, 'First Album'], [null, null], ['Other', 'Other']] as const) {
		const target = await createLibrary(account);
		const reused = await bodyOf<{ album: string | null }>(await api.post('/api/uploads/reuse', { headers: libraryHeader(target.id), data: { originalSha256, album } }), 201);
		expect(reused.album).toBe(expected);
	}
	await api.dispose();
});

test('upload routes require X-Library-Id while track reads check access to the song library', async () => {
	const { api, account, library } = await createEditor();
	const second = await createLibrary(account);
	const outsider = await createEditor();

	await expectError(await api.get('/api/uploads/space?sizeBytes=1'), 400, 'validation_failed');
	await expectError(
		await api.post('/api/tracks', {
			multipart: { file: { name: 'missing.wav', mimeType: 'audio/wav', buffer: nextAudio() }, title: 'Missing header', artistNames: 'Storage Artist' }
		}),
		400,
		'validation_failed'
	);

	const song = await bodyOf<Song>(
		await api.post('/api/tracks', {
			headers: libraryHeader(library.id),
			multipart: { file: { name: 'a.wav', mimeType: 'audio/wav', buffer: nextAudio() }, title: 'For the first', artistNames: 'Storage Artist' }
		}),
		201
	);
	await expectError(await api.post(`/api/tracks/${song.id}/finalize`, { data: { durationMs: 1000 } }), 400, 'validation_failed');
	expect((await api.get(`/api/tracks/${song.id}`)).status()).toBe(200);
	expect((await api.get(`/api/tracks/${song.id}`, { headers: libraryHeader(second.id) })).status()).toBe(200);
	await expectError(await outsider.api.get(`/api/tracks/${song.id}`, { headers: libraryHeader(library.id) }), 404, 'track_not_found');
	await Promise.all([api.dispose(), outsider.api.dispose()]);
});

test('copying songs into a library reuses blobs, skips duplicates, and enforces permissions', async () => {
	const owner = await createEditor();
	const target = await createLibrary(owner.account);
	const listener = await createAccount('copier');
	const listenerOwn = await createLibrary(listener);
	const hidden = await createEditor();
	expect((await admin.post(`/api/admin/tenants/${owner.library.id}/members`, { data: { userId: listener.id, role: 'viewer' } })).status()).toBe(201);
	const listenerApi = await signIn(listener);

	const audioA = nextAudio(10_000);
	const audioB = nextAudio(10_000);
	const audioC = nextAudio(10_000);
	const originalShaA = sha256(`copy-original-a-${crypto.randomUUID()}`);
	const cover = png('copied-cover');
	const songA = await upload(owner.api, owner.library, { title: 'Copy A', audio: audioA, cover, originalSha256: originalShaA });
	const songB = await upload(owner.api, owner.library, { title: 'Copy B', audio: audioB, cover });
	const songC = await upload(owner.api, owner.library, { title: 'Copy C', audio: audioC });
	const pending = await bodyOf<Song>(await post(owner.api, owner.library, { title: 'Copy Pending', audio: nextAudio() }), 201);
	const secret = await upload(hidden.api, hidden.library, { title: 'Copy Secret', audio: nextAudio() });

	const usedBefore = (await summaryOf()).usedBytes;
	expect(await addSongsToLibrary(owner.api, target.id, [songA.id, songB.id, songA.id])).toEqual({
		libraryId: target.id,
		libraryName: target.name,
		added: 2,
		alreadyPresent: 0
	});
	expect((await summaryOf()).usedBytes).toBe(usedBefore);

	const copiedSongs = (await bodyOf<{ items: Song[] }>(await owner.api.get(`/api/tracks?libraryId=${target.id}&sort=title:asc`), 200)).items;
	expect(copiedSongs.map((song) => [song.title, song.libraryName, song.artists.map((artist) => artist.name)])).toEqual([
		['Copy A', target.name, ['Storage Artist']],
		['Copy B', target.name, ['Storage Artist']]
	]);
	const copiedA = copiedSongs[0]!;
	expect(await (await owner.api.get(`/api/tracks/${copiedA.id}/stream`)).body()).toEqual(audioA);
	expect(await (await owner.api.get(copiedA.coverUrl!)).body()).toEqual(cover);

	expect(await addSongsToLibrary(owner.api, target.id, [songA.id, songB.id, songC.id])).toEqual({
		libraryId: target.id,
		libraryName: target.name,
		added: 1,
		alreadyPresent: 2
	});
	expect((await summaryOf()).usedBytes).toBe(usedBefore);

	const duplicateBytes = await upload(owner.api, owner.library, { title: 'Duplicate Bytes', audio: audioA });
	const duplicateOriginal = await upload(owner.api, owner.library, { title: 'Duplicate Original', audio: nextAudio(10_000), originalSha256: originalShaA });
	const usedAfterDuplicates = (await summaryOf()).usedBytes;
	expect(usedAfterDuplicates).toBe(usedBefore + 10_000);
	expect(await addSongsToLibrary(owner.api, target.id, [duplicateBytes.id, duplicateOriginal.id])).toEqual({
		libraryId: target.id,
		libraryName: target.name,
		added: 0,
		alreadyPresent: 2
	});

	expect(await addSongsToLibrary(listenerApi, listenerOwn.id, [songA.id])).toEqual({
		libraryId: listenerOwn.id,
		libraryName: listenerOwn.name,
		added: 1,
		alreadyPresent: 0
	});
	expect((await summaryOf()).usedBytes).toBe(usedAfterDuplicates);

	await expectError(await listenerApi.post(`/api/libraries/${owner.library.id}/songs`, { data: { trackIds: [songA.id] } }), 403, 'insufficient_role');
	await expectError(await listenerApi.post(`/api/libraries/${target.id}/songs`, { data: { trackIds: [songA.id] } }), 403, 'tenant_forbidden');

	const freshTarget = await createLibrary(owner.account);
	await expectError(await owner.api.post(`/api/libraries/${freshTarget.id}/songs`, { data: { trackIds: [songA.id, secret.id] } }), 404, 'track_not_found');
	await expectError(await owner.api.post(`/api/libraries/${freshTarget.id}/songs`, { data: { trackIds: [songA.id, pending.id] } }), 404, 'track_not_found');
	expect((await getLibrary(owner.api, freshTarget.id)).trackCount).toBe(0);

	expect(await discard(owner.api, songB.id)).toBe(0);
	const copiedB = copiedSongs[1]!;
	expect(await (await owner.api.get(`/api/tracks/${copiedB.id}/stream`)).body()).toEqual(audioB);
	expect(await discard(owner.api, copiedB.id)).toBe(audioB.length);
	await Promise.all([owner.api.dispose(), listenerApi.dispose(), hidden.api.dispose()]);
});
