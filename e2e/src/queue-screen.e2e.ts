import { expect, test, type Page } from '@playwright/test';
import type { Track } from './helpers/api';
import { audioOf, expectPlaying, playerBarOf, queueOnServer, titlesOf, uploadSongs } from './helpers/queue';

const navigationOf = (page: Page) => page.getByRole('navigation', { name: 'Primary navigation' });
const nowPlayingOf = (page: Page) => page.getByRole('list', { name: 'Now playing' });
const waitingOf = (page: Page) => page.getByRole('list', { name: 'Up next' });
const rowOf = (page: Page, song: Track) => waitingOf(page).getByRole('listitem').filter({ hasText: song.title });

async function expectOrder(page: Page, [playing, ...waiting]: readonly Track[]) {
	await expect(nowPlayingOf(page)).toContainText(playing!.title);
	await expect(nowPlayingOf(page).getByRole('listitem')).toHaveAttribute('aria-current', 'true');
	await expect
		.poll(() =>
			waitingOf(page)
				.getByRole('listitem')
				.evaluateAll((rows) =>
					rows
						.sort((left, right) => Number(left.getAttribute('aria-posinset')) - Number(right.getAttribute('aria-posinset')))
						.map((row) => (row as HTMLElement).innerText)
				)
				.then((texts) => texts.map((text) => waiting.find(({ title }) => text.includes(title))?.title ?? text))
		)
		.toEqual(titlesOf(waiting));
	await expect(audioOf(page)).toHaveAttribute('data-track-id', playing!.id);
}

for (const width of [320, 390]) {
	test.describe(`phone ${width}px wide`, () => {
		test.use({ viewport: { width, height: 640 }, isMobile: true, hasTouch: true });

		test('Queue shows the playing song first and lets the rest be played, moved and removed', async ({ page }) => {
			const songs = await uploadSongs(page, ['Alder', 'Briar', 'Clover', 'Daisy']);
			const [alder, briar, clover, daisy] = songs as [Track, Track, Track, Track];
			await queueOnServer(page, songs);
			await page.goto('/');
			await expect(navigationOf(page).getByRole('link')).toHaveText(['Home', 'Songs', 'Libraries', 'Search', 'Queue']);
			const cut = await navigationOf(page)
				.getByRole('link')
				.evaluateAll((links) => links.filter((link) => link.scrollWidth > link.clientWidth || link.getBoundingClientRect().height < 44).length);
			expect(cut).toBe(0);
			await navigationOf(page).getByRole('link', { name: 'Queue' }).tap();
			await expect(page).toHaveURL(/\/queue$/);
			await expect(navigationOf(page).getByRole('link', { name: 'Queue' })).toHaveAttribute('aria-current', 'page');
			await expectOrder(page, songs);

			await rowOf(page, clover).getByRole('button', { name: clover.title }).first().tap();
			await expectOrder(page, [clover, daisy, alder, briar]);
			await expectPlaying(page);
			await expect.poll(() => audioOf(page).evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
			await nowPlayingOf(page).getByRole('button', { name: clover.title }).tap();
			await expect(audioOf(page)).toHaveJSProperty('paused', true);

			await rowOf(page, briar).getByRole('button', { name: `Move ${briar.title}` }).press('ArrowUp');
			await expectOrder(page, [clover, daisy, briar, alder]);

			const handle = rowOf(page, alder).getByRole('button', { name: `Move ${alder.title}` });
			await handle.scrollIntoViewIfNeeded();
			await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
			const from = (await handle.boundingBox())!;
			const to = (await rowOf(page, daisy).boundingBox())!;
			await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
			await page.mouse.down();
			await page.mouse.move(from.x + from.width / 2, to.y + 10, { steps: 8 });
			await page.mouse.up();
			await expectOrder(page, [clover, alder, daisy, briar]);

			await rowOf(page, daisy).getByRole('button', { name: 'Remove from queue' }).tap();
			await expectOrder(page, [clover, alder, briar]);
			await page.getByRole('button', { name: 'Undo' }).tap();
			await expectOrder(page, [clover, alder, daisy, briar]);

			await page.getByRole('main').getByRole('button', { name: 'Clear' }).tap();
			await expect(page.getByRole('heading', { name: 'Your queue is empty' })).toBeVisible();
			await expect(playerBarOf(page)).toHaveCount(0);
			await page.getByRole('button', { name: 'Undo' }).last().tap();
			await expectOrder(page, [clover, alder, daisy, briar]);
			expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

			await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
			const last = (await rowOf(page, briar).boundingBox())!;
			const card = (await playerBarOf(page).boundingBox())!;
			expect(last.y + last.height).toBeLessThanOrEqual(card.y);
		});
	});
}

test('an empty queue leads to Songs', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await uploadSongs(page, []);
	await page.goto('/queue');
	await expect(page.getByRole('heading', { name: 'Your queue is empty' })).toBeVisible();
	await page.getByRole('main').getByRole('link', { name: 'Songs' }).click();
	await expect(page).toHaveURL(/\/library$/);
});

test('a desktop keeps Queue out of the sidebar but still opens its page', async ({ page }) => {
	const songs = await uploadSongs(page, ['Elder', 'Flax']);
	await queueOnServer(page, songs);
	await page.goto('/queue');
	await expectOrder(page, songs);
	await expect(navigationOf(page).getByRole('link')).toHaveText(['Home', 'Songs', 'Libraries', 'Search']);
});
