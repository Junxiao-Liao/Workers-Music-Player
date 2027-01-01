import { expect, type Page } from '@playwright/test';
import type { BrowserFile } from './song-files';

export const converted = { timeout: 45_000 };

export const addMusicButton = (page: Page) => page.getByRole('button', { name: 'Add music', exact: true });

export const chooseFiles = (page: Page, files: BrowserFile[]) => page.locator('input[type="file"][accept*=".lrc"]').first().setInputFiles(files);

export const uploadStrip = (page: Page) => page.getByRole('region', { name: 'Add music' });

export const stripToggle = (page: Page) => uploadStrip(page).locator('button[aria-expanded]');

export async function openStrip(page: Page) {
	await stripToggle(page).click();
	await expect(stripToggle(page)).toHaveAttribute('aria-expanded', 'true');
}

export const uploadRows = (page: Page) => uploadStrip(page).getByRole('listitem');

export const uploadRow = (page: Page, title: string) => uploadRows(page).filter({ hasText: title });

export async function dropFiles(page: Page, files: BrowserFile[], event: 'dragover' | 'drop') {
	const transfer = await page.evaluateHandle((items) => {
		const data = new DataTransfer();
		for (const { name, type, base64 } of items) {
			data.items.add(new File([Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))], name, { type }));
		}
		return data;
	}, files.map(({ name, mimeType, buffer }) => ({ name, type: mimeType, base64: buffer.toString('base64') })));
	await page.getByRole('main').dispatchEvent(event, { dataTransfer: transfer });
}
