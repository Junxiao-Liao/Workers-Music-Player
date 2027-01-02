const storageKey = 'workers-music-player-upload-library';

export function lastUploadLibrary(): string | null {
	try {
		return window.localStorage.getItem(storageKey);
	} catch {
		return null;
	}
}

export function rememberUploadLibrary(libraryId: string): void {
	try {
		window.localStorage.setItem(storageKey, libraryId);
	} catch {
		return;
	}
}
