import { expect, request as playwrightRequest, test, type APIRequestContext } from '@playwright/test';
import { apiUrl, createApiSession, createWav, defaultTenantId, e2ePassword, libraryHeader, secondaryTenantId, uploadTrack, uploadTracks } from './helpers/api';
import { bodyOf, createAccount, createLibrary, getLibrary, listLibraries, signIn, uniqueName, type Library, type Role } from './helpers/libraries';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const distinctPng = (tag: number) => Buffer.concat([png, Buffer.from([tag])]);

const createNamedLibrary = async (admin: APIRequestContext, name: string, ownerId: string, members: { userId: string; role: Role }[] = []) =>
	(await bodyOf<{ tenant: Library }>(
		await admin.post(apiUrl('/api/admin/tenants'), { data: { name, ownerUserId: ownerId, members } }),
		201
	)).tenant;

test('session and preferences round trip through the typed API without an active library', async () => {
	const api = await createApiSession('admin');
	const session = await api.get(apiUrl('/api/auth/session'));
	expect(session.status()).toBe(200);
	const sessionBody = await session.json();
	expect(sessionBody.user.username).toBe('admin');
	expect(sessionBody).not.toHaveProperty('activeTenantId');
	expect(sessionBody.user).not.toHaveProperty('lastActiveTenantId');
	expect(sessionBody.tenants.map((tenant: { tenantId: string; tenantName: string }) => [tenant.tenantId, tenant.tenantName])).toEqual(
		expect.arrayContaining([
			[defaultTenantId, 'Default'],
			[secondaryTenantId, 'Secondary']
		])
	);

	const freshSignin = await api.post(apiUrl('/api/auth/signin'), {
		data: { username: 'admin', password: e2ePassword }
	});
	expect(freshSignin.status(), await freshSignin.text()).toBe(200);
	const signedIn = await freshSignin.json();
	expect(signedIn).not.toHaveProperty('activeTenantId');
	expect(signedIn.user).not.toHaveProperty('lastActiveTenantId');

	const patch = await api.patch(apiUrl('/api/me/preferences'), {
		data: { autoPlayNext: false, preferSyncedLyrics: false, defaultLibrarySort: 'title:asc' }
	});
	expect(patch.status(), await patch.text()).toBe(200);
	const preferences = await patch.json();
	expect(preferences.autoPlayNext).toBe(false);
	expect(preferences.preferSyncedLyrics).toBe(false);
	expect(preferences.defaultLibrarySort).toBe('title:asc');

	const invalid = await api.patch(apiUrl('/api/me/preferences'), {
		data: { defaultLibrarySort: 'artist:asc' }
	});
	expect(invalid.status()).toBe(400);
	expect((await invalid.json()).error.code).toBe('validation_failed');

	const restore = await api.patch(apiUrl('/api/me/preferences'), {
		data: { autoPlayNext: true, preferSyncedLyrics: true, defaultLibrarySort: 'createdAt:desc' }
	});
	expect(restore.status(), await restore.text()).toBe(200);

	expect([404, 405]).toContain((await api.post(apiUrl('/api/auth/switch-tenant'), { data: { tenantId: secondaryTenantId } })).status());
	const playlists = await api.get(apiUrl('/api/playlists'));
	expect(playlists.status() === 404 || (playlists.headers()['content-type'] ?? '').startsWith('text/html')).toBe(true);
	await api.dispose();
});

test('track upload, cover retrieval, cursor pagination, validation, and range streaming work', async () => {
	const api = await createApiSession('admin');
	const headers = libraryHeader(defaultTenantId);
	const stamp = Date.now();
	const titles = [`API Alpha ${stamp}`, `API Beta ${stamp}`, `API Gamma ${stamp}`];
	const tracks = await uploadTracks(
		api,
		titles.map((title, index) => ({ title, artist: 'Cursor Artist', seconds: 2, trackNumber: index + 1 })),
		defaultTenantId
	);
	expect(tracks[0]!.artists.map((artist) => artist.name)).toEqual(['Cursor Artist']);
	expect(tracks[0]!.tenantId).toBe(defaultTenantId);
	expect(tracks[0]!.libraryName).toBe('Default');

	const missingHeader = await api.post(apiUrl('/api/tracks'), {
		multipart: {
			file: { name: 'missing-lib.wav', mimeType: 'audio/wav', buffer: createWav(1) },
			title: `No Header ${stamp}`
		}
	});
	expect(missingHeader.status()).toBe(400);
	expect(await missingHeader.json()).toMatchObject({ error: { code: 'validation_failed', fields: { 'X-Library-Id': expect.any(String) } } });

	const cover = await api.post(apiUrl('/api/tracks'), {
		headers,
		multipart: {
			file: { name: 'covered.wav', mimeType: 'audio/wav', buffer: createWav(1) },
			cover: { name: 'cover.png', mimeType: 'image/png', buffer: png },
			title: `API Covered ${stamp}`,
			artistNames: 'Cover Artist'
		}
	});
	expect(cover.status(), await cover.text()).toBe(201);
	const covered = await cover.json();
	const coverResponse = await api.get(apiUrl(`/api/tracks/${covered.id}/cover`));
	expect(coverResponse.status()).toBe(200);
	expect(coverResponse.headers()['content-type']).toBe('image/png');

	const firstPage = await api.get(apiUrl('/api/tracks?q=Cursor%20Artist&sort=title:asc&limit=2'));
	expect(firstPage.status(), await firstPage.text()).toBe(200);
	const first = await firstPage.json();
	expect(first.items).toHaveLength(2);
	expect(first.items.map((track: { title: string }) => track.title)).toEqual(titles.slice(0, 2).sort());
	expect(first.nextCursor).toBeTruthy();

	const secondPage = await api.get(apiUrl(`/api/tracks?q=Cursor%20Artist&sort=title:asc&limit=2&cursor=${encodeURIComponent(first.nextCursor)}`));
	expect(secondPage.status(), await secondPage.text()).toBe(200);
	const second = await secondPage.json();
	expect(second.items).toHaveLength(1);
	expect(second.nextCursor).toBeNull();

	const mismatch = await api.get(apiUrl(`/api/tracks?q=other&sort=title:asc&limit=2&cursor=${encodeURIComponent(first.nextCursor)}`));
	expect(mismatch.status()).toBe(400);
	expect((await mismatch.json()).error.code).toBe('validation_failed');

	const libraryMismatch = await api.get(
		apiUrl(`/api/tracks?q=Cursor%20Artist&libraryId=${defaultTenantId}&sort=title:asc&limit=2&cursor=${encodeURIComponent(first.nextCursor)}`)
	);
	expect(libraryMismatch.status()).toBe(400);
	expect((await libraryMismatch.json()).error.code).toBe('validation_failed');

	const invalidSort = await api.get(apiUrl('/api/tracks?sort=bogus:asc'));
	expect(invalidSort.status()).toBe(400);
	expect((await invalidSort.json()).error.fields.sort).toBeTruthy();

	const stream = await api.get(apiUrl(`/api/tracks/${tracks[0]!.id}/stream`));
	expect(stream.status()).toBe(200);
	expect(stream.headers()['content-type']).toBe('audio/wav');
	expect(stream.headers()['accept-ranges']).toBe('bytes');
	expect(stream.headers()['cache-control']).toBe('private, max-age=3600, no-transform');
	expect(stream.headers()['etag']).toBeTruthy();
	const totalSize = createWav(2).byteLength;
	expect(stream.headers()['content-length']).toBe(String(totalSize));

	const ranged = await api.get(apiUrl(`/api/tracks/${tracks[0]!.id}/stream`), {
		headers: { Range: 'bytes=0-99' }
	});
	expect(ranged.status()).toBe(206);
	expect(ranged.headers()['content-range']).toBe(`bytes 0-99/${totalSize}`);
	expect(ranged.headers()['content-length']).toBe('100');
	expect(ranged.headers()['cache-control']).toBe('private, max-age=3600, no-transform');
	expect((await ranged.body()).byteLength).toBe(100);

	const suffix = await api.get(apiUrl(`/api/tracks/${tracks[0]!.id}/stream`), {
		headers: { Range: 'bytes=-100' }
	});
	expect(suffix.status()).toBe(206);
	expect(suffix.headers()['content-range']).toBe(`bytes ${totalSize - 100}-${totalSize - 1}/${totalSize}`);
	expect((await suffix.body()).byteLength).toBe(100);

	const openEnded = await api.get(apiUrl(`/api/tracks/${tracks[0]!.id}/stream`), {
		headers: { Range: 'bytes=100-' }
	});
	expect(openEnded.status()).toBe(206);
	expect(openEnded.headers()['content-range']).toBe(`bytes 100-${totalSize - 1}/${totalSize}`);
	expect(openEnded.headers()['content-length']).toBe(String(totalSize - 100));

	const unsatisfiable = await api.get(apiUrl(`/api/tracks/${tracks[0]!.id}/stream`), {
		headers: { Range: `bytes=${totalSize}-` }
	});
	expect(unsatisfiable.status()).toBe(416);
	expect(unsatisfiable.headers()['content-range']).toBe(`bytes */${totalSize}`);

	const inverted = await api.get(apiUrl(`/api/tracks/${tracks[0]!.id}/stream`), {
		headers: { Range: 'bytes=100-99' }
	});
	expect(inverted.status()).toBe(416);

	const ticketResponse = await api.get(apiUrl(`/api/tracks/${tracks[0]!.id}/stream-ticket`));
	expect(ticketResponse.status(), await ticketResponse.text()).toBe(200);
	const ticket = await ticketResponse.json();
	expect(ticket.url).toContain(`/api/tracks/${tracks[0]!.id}/stream?`);
	expect(new Date(ticket.expiresAt).getTime()).toBeGreaterThan(Date.now());

	const anonymous = await playwrightRequest.newContext();
	const signed = await anonymous.get(apiUrl(ticket.url));
	expect(signed.status()).toBe(200);
	expect(signed.headers()['content-length']).toBe(String(totalSize));
	expect((await signed.body()).byteLength).toBe(totalSize);

	const invalidSignature = await anonymous.get(apiUrl(ticket.url.replace(/signature=[^&]+/, 'signature=invalid')));
	expect(invalidSignature.status()).toBe(401);
	await anonymous.dispose();

	const unsupported = await api.post(apiUrl('/api/tracks'), {
		headers,
		multipart: {
			file: { name: `unsupported-${stamp}.ogg`, mimeType: 'audio/ogg', buffer: createWav(1) },
			title: `Unsupported Ogg ${stamp}`
		}
	});
	expect(unsupported.status()).toBe(415);
	await api.dispose();
});

test('every song order pages through ties and missing values across libraries without gaps or repeats', async () => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'sort_owner');
	const viewer = await createAccount(admin, 'sort_viewer');
	const stamp = Date.now();
	const firstLib = await createNamedLibrary(admin, `aaa-sort-${stamp}`, owner.id, [{ userId: viewer.id, role: 'viewer' }]);
	const secondLib = await createNamedLibrary(admin, `zzz-sort-${stamp}`, owner.id);
	const { api } = await signIn(owner);
	const { api: viewerApi } = await signIn(viewer);
	const tag = `Tag${stamp}`;

	await uploadTracks(
		api,
		[
			{ title: `Same ${tag}`, artist: 'Alpha Artist', album: 'Aurora', seconds: 1 },
			{ title: `Same ${tag}`, artist: 'Alpha Artist', album: 'Aurora', seconds: 1 }
		],
		firstLib.id
	);
	await uploadTracks(api, [{ title: `Other ${tag}`, artist: 'Zeta Artist', album: 'Zenith', seconds: 2 }], secondLib.id);
	const noArtist = await api.post(apiUrl('/api/tracks'), {
		headers: libraryHeader(secondLib.id),
		multipart: {
			file: { name: 'no-artist.wav', mimeType: 'audio/wav', buffer: createWav(3) },
			title: `NoArtist ${tag}`,
			album: 'Middle'
		}
	});
	expect(noArtist.status(), await noArtist.text()).toBe(201);
	const noArtistPending = await noArtist.json() as { id: string };
	expect((await api.post(apiUrl(`/api/tracks/${noArtistPending.id}/finalize`), { headers: libraryHeader(secondLib.id), data: { durationMs: 3000 } })).status()).toBe(200);

	for (const [lib, title, artist] of [
		[secondLib, `Same ${tag}`, 'Beta Artist'],
		[firstLib, `曲 ${tag}`, 'Middle Artist']
	] as const) {
		const pending = await api.post(apiUrl('/api/tracks'), {
			headers: libraryHeader(lib.id),
			multipart: {
				file: { name: `${title}.wav`, mimeType: 'audio/wav', buffer: createWav(1) },
				title,
				artistNames: artist
			}
		});
		expect(pending.status(), await pending.text()).toBe(201);
	}

	type Song = { id: string; tenantId: string; libraryName: string; title: string; artists: { name: string }[]; album: string | null; durationMs: number | null; createdAt: string };
	const page = async (sort: string, limit: number, extra: Record<string, string> = {}, cursor?: string) => {
		const query = new URLSearchParams({ q: tag, includePending: 'true', sort, limit: String(limit), ...extra, ...(cursor ? { cursor } : {}) });
		const response = await api.get(apiUrl(`/api/tracks?${query}`));
		expect(response.status(), await response.text()).toBe(200);
		return await response.json() as { items: Song[]; nextCursor: string | null };
	};
	const walk = async (sort: string, extra: Record<string, string> = {}, cursor?: string): Promise<Song[]> => {
		const { items, nextCursor } = await page(sort, 1, extra, cursor);
		return nextCursor ? [...items, ...await walk(sort, extra, nextCursor)] : items;
	};
	const keys: Record<string, (song: Song) => string | number> = {
		createdAt: (song) => song.createdAt,
		title: (song) => ['NoArtist', 'Other', '曲', 'Same'].findIndex((word) => song.title.startsWith(word)),
		artist: (song) => song.artists.map((artist) => artist.name.toLowerCase()).join('\x1f'),
		album: (song) => song.album ?? '',
		library: (song) => song.libraryName,
		durationMs: (song) => song.durationMs ?? -1
	};

	for (const [field, keyOf] of Object.entries(keys)) {
		const ascending = await walk(`${field}:asc`);
		expect(new Set(ascending.map((song) => song.id)).size).toBe(6);
		expect(ascending).toEqual((await page(`${field}:asc`, 50)).items);
		const sorted = ascending.map(keyOf);
		expect(sorted).toEqual([...sorted].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)));
		expect((await walk(`${field}:desc`)).map((song) => song.id)).toEqual(ascending.map((song) => song.id).reverse());
	}

	const onlyFirst = await page('title:asc', 50, { libraryId: firstLib.id });
	expect(onlyFirst.items).toHaveLength(3);
	expect(onlyFirst.items.every((song) => song.tenantId === firstLib.id && song.libraryName === firstLib.name)).toBe(true);

	const viewerPending = await bodyOf<{ items: Song[] }>(await viewerApi.get(apiUrl(`/api/tracks?q=${tag}&includePending=true`)), 200);
	expect(viewerPending.items).toHaveLength(2);
	expect(viewerPending.items.every((song) => song.tenantId === firstLib.id && song.durationMs !== null)).toBe(true);

	const inaccessible = await viewerApi.get(apiUrl(`/api/tracks?libraryId=${secondLib.id}`));
	expect(inaccessible.status()).toBe(404);
	expect((await inaccessible.json()).error.code).toBe('tenant_not_found');

	const encode = (payload: unknown) => btoa(encodeURIComponent(JSON.stringify(payload)));
	const retiredV1 = encode({ v: 1, q: null, includePending: false, sort: 'title:asc', offset: 2 });
	const retiredV2 = encode({ v: 2, q: null, includePending: false, sort: 'title:asc', key: 'a', id: 'trk_1' });
	for (const cursor of [retiredV1, retiredV2, 'not-a-cursor']) {
		const response = await api.get(apiUrl(`/api/tracks?sort=title:asc&cursor=${encodeURIComponent(cursor)}`));
		expect(response.status()).toBe(400);
		expect((await response.json()).error.fields.cursor).toBeTruthy();
	}
	await Promise.all([api.dispose(), viewerApi.dispose(), admin.dispose()]);
});

test('libraries catalog, merged artists, unified queue, and playback history span accessible libraries', async () => {
	const admin = await createApiSession('admin');
	const owner = await createAccount(admin, 'catalog_owner');
	const outsider = await createAccount(admin, 'catalog_outsider');
	const stamp = Date.now();
	const alphaLib = await createNamedLibrary(admin, `Alpha Lib ${stamp}`, owner.id);
	const betaLib = await createNamedLibrary(admin, `Beta Lib ${stamp}`, owner.id);
	const hiddenLib = await createNamedLibrary(admin, `Hidden Lib ${stamp}`, outsider.id);
	const { api } = await signIn(owner);
	const { api: outsiderApi } = await signIn(outsider);
	const sharedArtist = `Merged Artist ${stamp}`;

	const uploadWithCover = async (library: Library, title: string, album: string, coverTag: number, seconds = 2) => {
		const created = await bodyOf<{ id: string }>(
			await api.post(apiUrl('/api/tracks'), {
				headers: libraryHeader(library.id),
				multipart: {
					file: { name: `${title}.wav`, mimeType: 'audio/wav', buffer: createWav(seconds) },
					cover: { name: 'cover.png', mimeType: 'image/png', buffer: distinctPng(coverTag) },
					title,
					artistNames: sharedArtist,
					album
				}
			}),
			201
		);
		return bodyOf<{ id: string; tenantId: string; libraryName: string; artists: { id: string; name: string }[] }>(
			await api.post(apiUrl(`/api/tracks/${created.id}/finalize`), { headers: libraryHeader(library.id), data: { durationMs: seconds * 1000 } }),
			200
		);
	};

	const trackA1 = await uploadWithCover(alphaLib, `Merge A1 ${stamp}`, 'Album 1', 1, 2);
	const trackA2 = await uploadWithCover(alphaLib, `Merge A2 ${stamp}`, 'Album 2', 2, 3);
	const trackB1 = await uploadWithCover(betaLib, `Merge B1 ${stamp}`, 'Album 3', 3, 4);
	await uploadWithCover(betaLib, `Merge B2 ${stamp}`, 'Album 4', 4, 5);
	await uploadWithCover(betaLib, `Merge B3 ${stamp}`, 'Album 5', 5, 6);
	const hiddenTrack = await uploadTrack(outsiderApi, { title: `Secret ${stamp}`, artist: `Hidden Artist ${stamp}`, seconds: 2 }, hiddenLib.id);

	const libs = await listLibraries(api);
	expect(libs.map((library) => library.id)).toEqual([alphaLib.id, betaLib.id]);
	expect(libs[0]).toMatchObject({ id: alphaLib.id, name: alphaLib.name, role: 'owner', trackCount: 2, totalDurationMs: 5000 });
	expect(libs[1]).toMatchObject({ id: betaLib.id, name: betaLib.name, role: 'owner', trackCount: 3, totalDurationMs: 15000 });
	expect((await listLibraries(api, `Beta Lib ${stamp}`)).map((library) => library.id)).toEqual([betaLib.id]);
	expect(await getLibrary(api, alphaLib.id)).toMatchObject({ id: alphaLib.id, trackCount: 2, totalDurationMs: 5000 });
	expect((await api.get(apiUrl(`/api/libraries/${hiddenLib.id}`))).status()).toBe(404);

	const artistIdA = trackA1.artists[0]!.id;
	const artistIdB = trackB1.artists[0]!.id;
	expect(artistIdA).not.toBe(artistIdB);
	const expectedCanonical = artistIdA < artistIdB ? artistIdA : artistIdB;

	const artistList = await bodyOf<{ items: { id: string; name: string; trackCount: number; albumCount: number; coverSong: unknown; coverSongs: unknown[] }[] }>(
		await api.get(apiUrl(`/api/artists?q=${encodeURIComponent(sharedArtist)}`)),
		200
	);
	expect(artistList.items).toHaveLength(1);
	expect(artistList.items[0]).toMatchObject({ id: expectedCanonical, name: sharedArtist, trackCount: 5, albumCount: 5 });
	expect(artistList.items[0]!.coverSongs).toHaveLength(4);
	expect(artistList.items[0]!.coverSong).toEqual(artistList.items[0]!.coverSongs[0]);

	for (const aliasId of [artistIdA, artistIdB]) {
		const detail = await bodyOf<{ id: string; trackCount: number; albumCount: number; totalDurationMs: number }>(
			await api.get(apiUrl(`/api/artists/${aliasId}`)),
			200
		);
		expect(detail).toMatchObject({ id: expectedCanonical, trackCount: 5, albumCount: 5, totalDurationMs: 20000 });
		const songs = await bodyOf<{ items: { id: string; tenantId: string; libraryName: string }[] }>(
			await api.get(apiUrl(`/api/artists/${aliasId}/tracks`)),
			200
		);
		expect(songs.items).toHaveLength(5);
		expect(new Set(songs.items.map((song) => song.libraryName))).toEqual(new Set([alphaLib.name, betaLib.name]));
	}

	const queued = await bodyOf<{ items: { id: string; track: { id: string; tenantId: string; libraryName: string } }[] }>(
		await api.post(apiUrl('/api/queue/items'), { data: { trackIds: [trackA1.id, trackB1.id, trackA2.id] } }),
		201
	);
	expect(queued.items.map((item) => [item.track.id, item.track.libraryName])).toEqual([
		[trackA1.id, alphaLib.name],
		[trackB1.id, betaLib.name],
		[trackA2.id, alphaLib.name]
	]);
	for (const item of queued.items) expect(item).not.toHaveProperty('tenantId');
	const refuseHidden = await api.post(apiUrl('/api/queue/items'), { data: { trackIds: [hiddenTrack.id] } });
	expect(refuseHidden.status()).toBe(404);
	expect((await refuseHidden.json()).error.code).toBe('track_not_found');

	const now = new Date().toISOString();
	const recorded = await api.post(apiUrl('/api/playback-events'), {
		data: {
			events: [
				{ trackId: trackA1.id, startedAt: now, positionMs: 500, event: 'progress' },
				{ trackId: trackB1.id, startedAt: now, positionMs: 1200, event: 'progress' }
			]
		}
	});
	expect(recorded.status(), await recorded.text()).toBe(204);

	const recent = await bodyOf<{ items: { track: { id: string; libraryName: string } }[] }>(await api.get(apiUrl('/api/me/recent-tracks')), 200);
	expect(recent.items.map((item) => item.track.id)).toEqual(expect.arrayContaining([trackA1.id, trackB1.id]));
	for (const item of recent.items) expect(item).not.toHaveProperty('playlistId');

	const home = await bodyOf<{ libraries: { id: string }[]; continueListening: { track: { id: string } }[] }>(await api.get(apiUrl('/api/home?limit=1')), 200);
	expect(home).not.toHaveProperty('playlists');
	expect(home.libraries.map((library) => library.id)).toEqual([alphaLib.id]);

	const search = await bodyOf<{ libraries: { id: string }[] }>(await api.get(apiUrl(`/api/search?q=${encodeURIComponent(`Lib ${stamp}`)}&limit=1`)), 200);
	expect(search).not.toHaveProperty('playlists');
	expect(search.libraries.map((library) => library.id)).toEqual([alphaLib.id]);

	await Promise.all([api.dispose(), outsiderApi.dispose(), admin.dispose()]);
});

test('admins see all active libraries without explicit membership', async () => {
	const admin = await createApiSession('admin');
	const outsider = await createAccount(admin, 'admin_vis_owner');
	const stamp = Date.now();
	const solo = await createNamedLibrary(admin, `000-admin-solo-${stamp}`, outsider.id);
	const { api: outsiderApi } = await signIn(outsider);
	const track = await uploadTrack(outsiderApi, { title: `Solo Track ${stamp}`, artist: `Solo Artist ${stamp}`, seconds: 3 }, solo.id);

	const session = await bodyOf<{ tenants: { tenantId: string; tenantName: string; role: string | null }[] }>(await admin.get(apiUrl('/api/auth/session')), 200);
	expect(session.tenants).toContainEqual(expect.objectContaining({ tenantId: solo.id, tenantName: solo.name, role: null }));

	expect(await listLibraries(admin, solo.name)).toEqual([expect.objectContaining({ id: solo.id, name: solo.name, role: null, trackCount: 1 })]);
	expect(await getLibrary(admin, solo.id)).toMatchObject({ id: solo.id, name: solo.name, role: null, trackCount: 1, totalDurationMs: 3000 });

	const cross = await bodyOf<{ items: { id: string; libraryName: string }[] }>(await admin.get(apiUrl(`/api/tracks?q=Solo%20Track%20${stamp}`)), 200);
	expect(cross.items).toEqual([expect.objectContaining({ id: track.id, libraryName: solo.name })]);
	const scoped = await bodyOf<{ items: { id: string }[] }>(await admin.get(apiUrl(`/api/tracks?libraryId=${solo.id}`)), 200);
	expect(scoped.items.map((item) => item.id)).toEqual([track.id]);

	const home = await bodyOf<{ libraries: { id: string; role: string | null }[]; recentlyAdded: { id: string }[] }>(await admin.get(apiUrl('/api/home?limit=20')), 200);
	expect(home.libraries).toContainEqual(expect.objectContaining({ id: solo.id, role: null }));
	expect(home.recentlyAdded.some((item) => item.id === track.id)).toBe(true);

	const search = await bodyOf<{ tracks: { id: string }[]; artists: { name: string }[]; libraries: { id: string; role: string | null }[] }>(
		await admin.get(apiUrl(`/api/search?q=${encodeURIComponent(`000-admin-solo-${stamp}`)}`)),
		200
	);
	expect(search.libraries).toContainEqual(expect.objectContaining({ id: solo.id, role: null }));
	const songSearch = await bodyOf<{ tracks: { id: string }[]; artists: { name: string }[] }>(
		await admin.get(apiUrl(`/api/search?q=${encodeURIComponent(`Solo Artist ${stamp}`)}`)),
		200
	);
	expect(songSearch.tracks.some((item) => item.id === track.id)).toBe(true);
	expect(songSearch.artists.some((item) => item.name === `Solo Artist ${stamp}`)).toBe(true);

	await Promise.all([outsiderApi.dispose(), admin.dispose()]);
});

test('bulk queue sync accepts local item ids, reconciles order and current item, and survives reload', async () => {
	const api = await createApiSession('member');
	const stamp = Date.now();
	const tracks = await uploadTracks(
		api,
		[
			{ title: `Queue One ${stamp}`, artist: 'Queue Artist' },
			{ title: `Queue Two ${stamp}`, artist: 'Queue Artist' },
			{ title: `Queue Three ${stamp}`, artist: 'Queue Artist' }
		],
		defaultTenantId
	);
	const localIds = tracks.map(() => `qi_${crypto.randomUUID()}`);
	const initial = await api.put(apiUrl('/api/queue/sync'), {
		data: {
			items: tracks.map((track, index) => ({
				itemId: localIds[index],
				trackId: track.id,
				isCurrent: index === 0
			}))
		}
	});
	expect(initial.status(), await initial.text()).toBe(200);
	const initialState = await initial.json();
	expect(initialState.items.map((item: { id: string }) => item.id)).toEqual(localIds);
	expect(initialState.currentItemId).toBe(localIds[0]);
	expect(initialState.items[0]).not.toHaveProperty('tenantId');
	expect(initialState.items[0].track.libraryName).toBe('Default');
	expect(initialState.items[0].track.artists.map((artist: { name: string }) => artist.name)).toEqual(['Queue Artist']);

	const reordered = await api.put(apiUrl('/api/queue/sync'), {
		data: {
			items: [2, 0, 1].map((trackIndex) => ({
				itemId: localIds[trackIndex],
				trackId: tracks[trackIndex]!.id,
				isCurrent: trackIndex === 2
			}))
		}
	});
	expect(reordered.status(), await reordered.text()).toBe(200);
	const reorderedState = await reordered.json();
	expect(reorderedState.items.map((item: { id: string }) => item.id)).toEqual([localIds[2], localIds[0], localIds[1]]);
	expect(reorderedState.currentItemId).toBe(localIds[2]);

	const reload = await api.get(apiUrl('/api/queue'));
	expect(reload.status()).toBe(200);
	expect((await reload.json()).items.map((item: { id: string }) => item.id)).toEqual([localIds[2], localIds[0], localIds[1]]);

	const invalidCurrent = await api.put(apiUrl('/api/queue/sync'), {
		data: {
			items: tracks.map((track, index) => ({ itemId: localIds[index], trackId: track.id, isCurrent: index < 2 }))
		}
	});
	expect(invalidCurrent.status()).toBe(400);
	expect((await invalidCurrent.json()).error.code).toBe('validation_failed');
	await api.dispose();
});

test('queue sync survives overlapping writes, restores removed items and never touches another person', async () => {
	const member = await createApiSession('member');
	const admin = await createApiSession('admin');
	const tracks = await uploadTracks(
		admin,
		['One', 'Two', 'Three'].map((name) => ({ title: `Overlap ${name}`, seconds: 0.2 })),
		defaultTenantId
	);
	const items = tracks.map((track, index) => ({ itemId: `qi_${crypto.randomUUID()}`, trackId: track.id, isCurrent: index === 1 }));
	type Queue = { items: { id: string }[]; currentItemId: string | null };
	const sync = (api: APIRequestContext, entries: typeof items) => api.put(apiUrl('/api/queue/sync'), { data: { items: entries } });
	const queueOf = async (api: APIRequestContext) => await (await api.get(apiUrl('/api/queue'))).json() as Queue;
	const expected = { ids: items.map((item) => item.itemId), currentItemId: items[1]!.itemId };
	const summary = ({ items: rows, currentItemId }: Queue) => ({ ids: rows.map((row) => row.id), currentItemId });

	const overlapping = await Promise.all([1, 2, 3, 4].map(() => sync(member, items)));
	expect(overlapping.map((response) => response.status())).toEqual([200, 200, 200, 200]);
	expect(summary(await queueOf(member))).toEqual(expected);

	expect((await sync(member, [])).status()).toBe(200);
	expect((await queueOf(member)).items).toEqual([]);
	expect((await sync(member, items)).status()).toBe(200);
	expect(summary(await queueOf(member))).toEqual(expected);

	expect((await sync(admin, items)).status()).toBe(200);
	expect((await queueOf(admin)).items).toEqual([]);
	expect(summary(await queueOf(member))).toEqual(expected);

	expect((await admin.delete(apiUrl(`/api/tracks/${tracks[0]!.id}`))).status()).toBe(204);
	expect((await sync(member, items)).status()).toBe(200);
	expect(summary(await queueOf(member))).toEqual({ ...expected, ids: expected.ids.slice(1) });
	await admin.dispose();
	await member.dispose();
});

test('playback telemetry feeds recent tracks, continue listening, home aggregation, and global search', async () => {
	const api = await createApiSession('member');
	const stamp = Date.now();
	const title = `Telemetry ${stamp}`;
	const track = await uploadTrack(api, { title, artist: `Telemetry Artist ${stamp}`, album: 'Telemetry Album', seconds: 30 }, defaultTenantId);
	const event = await api.post(apiUrl('/api/playback-events'), {
		data: {
			events: [{
				trackId: track.id,
				startedAt: new Date().toISOString(),
				positionMs: 1200,
				event: 'progress'
			}]
		}
	});
	expect(event.status(), await event.text()).toBe(204);

	const continueResponse = await api.get(apiUrl('/api/me/continue-listening'));
	expect(continueResponse.status()).toBe(200);
	const continuing = await continueResponse.json();
	expect(continuing.items.some((item: { track: { id: string }; lastPositionMs: number }) => item.track.id === track.id && item.lastPositionMs === 1200)).toBe(true);
	expect(continuing.items[0]).not.toHaveProperty('playlistId');
	expect(continuing.items[0].track.artists.map((artist: { name: string }) => artist.name)).toContain(`Telemetry Artist ${stamp}`);

	const recentResponse = await api.get(apiUrl('/api/me/recent-tracks'));
	expect(recentResponse.status()).toBe(200);
	const recent = await recentResponse.json();
	expect(recent.items.some((item: { track: { id: string } }) => item.track.id === track.id)).toBe(true);
	expect(recent.items[0]).not.toHaveProperty('playlistId');

	const home = await api.get(apiUrl('/api/home'));
	expect(home.status(), await home.text()).toBe(200);
	const homeBody = await home.json();
	expect(homeBody).not.toHaveProperty('playlists');
	expect(homeBody.libraries.map((library: { id: string }) => library.id)).toEqual(expect.arrayContaining([defaultTenantId, secondaryTenantId]));
	expect(homeBody.continueListening.some((item: { track: { id: string } }) => item.track.id === track.id)).toBe(true);
	expect(homeBody.recentlyAdded.some((item: { id: string }) => item.id === track.id)).toBe(true);

	const search = await api.get(apiUrl(`/api/search?q=${encodeURIComponent(`Telemetry Artist ${stamp}`)}`));
	expect(search.status(), await search.text()).toBe(200);
	const results = await search.json();
	expect(results).not.toHaveProperty('playlists');
	expect(results.tracks.some((item: { id: string }) => item.id === track.id)).toBe(true);
	expect(results.artists.some((item: { name: string }) => item.name === `Telemetry Artist ${stamp}`)).toBe(true);

	const libSearch = await api.get(apiUrl('/api/search?q=Secondary'));
	expect(libSearch.status(), await libSearch.text()).toBe(200);
	expect((await libSearch.json()).libraries).toEqual([expect.objectContaining({ id: secondaryTenantId, name: 'Secondary' })]);

	const emptySearch = await api.get(apiUrl('/api/search'));
	expect(emptySearch.status()).toBe(400);
	await api.dispose();
});
