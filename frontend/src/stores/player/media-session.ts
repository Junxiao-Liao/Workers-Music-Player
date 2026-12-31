export type NowPlayingCard = {
	itemId: string;
	title: string;
	artist: string;
	album: string;
	coverUrl: string | null;
};

const artworkSizes = ['96x96', '192x192', '512x512'] as const;

let shownCard: NowPlayingCard | null = null;
let shownArtwork: { coverUrl: string; images: MediaImage[] } | null = null;

const supported = () => 'mediaSession' in navigator;

function artworkFor(coverUrl: string): MediaImage[] {
	if (shownArtwork?.coverUrl !== coverUrl) {
		const src = new URL(coverUrl, window.location.origin).href;
		shownArtwork = { coverUrl, images: artworkSizes.map((sizes) => ({ src, sizes })) };
	}
	return shownArtwork.images;
}

const isShown = (card: NowPlayingCard) =>
	shownCard !== null &&
	shownCard.itemId === card.itemId &&
	shownCard.title === card.title &&
	shownCard.artist === card.artist &&
	shownCard.album === card.album &&
	shownCard.coverUrl === card.coverUrl;

export function showNowPlaying(card: NowPlayingCard) {
	if (!supported() || isShown(card)) return;
	const { title, artist, album, coverUrl } = card;
	navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album, ...(coverUrl ? { artwork: artworkFor(coverUrl) } : {}) });
	shownCard = card;
}

export function clearNowPlaying() {
	shownCard = null;
	if (!supported()) return;
	navigator.mediaSession.metadata = null;
	navigator.mediaSession.playbackState = 'none';
}

export function setMediaPosition(input: { durationMs: number; positionMs: number; playbackRate: number }) {
	if (!supported() || !('setPositionState' in navigator.mediaSession) || input.durationMs <= 0) return;
	const duration = input.durationMs / 1_000;
	try {
		navigator.mediaSession.setPositionState({ duration, playbackRate: input.playbackRate, position: Math.min(input.positionMs / 1_000, duration) });
	} catch {
		navigator.mediaSession.setPositionState({ duration });
	}
}

export function setMediaPlaybackState(state: MediaSessionPlaybackState) {
	if (supported()) navigator.mediaSession.playbackState = state;
}

export function installMediaActions(actions: { play(): void; pause(): void; previous(): void; next(): void; seek(positionMs: number): void }) {
	if (!supported()) return;
	navigator.mediaSession.setActionHandler('play', actions.play);
	navigator.mediaSession.setActionHandler('pause', actions.pause);
	navigator.mediaSession.setActionHandler('previoustrack', actions.previous);
	navigator.mediaSession.setActionHandler('nexttrack', actions.next);
	navigator.mediaSession.setActionHandler('seekbackward', null);
	navigator.mediaSession.setActionHandler('seekforward', null);
	navigator.mediaSession.setActionHandler('seekto', (details) => {
		if (typeof details.seekTime === 'number') actions.seek(details.seekTime * 1_000);
	});
}
