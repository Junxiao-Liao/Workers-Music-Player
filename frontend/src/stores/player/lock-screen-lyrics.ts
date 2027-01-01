import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type LockScreenLyricsStore = { enabled: boolean };

const useLockScreenLyricsStore = create<LockScreenLyricsStore>()(persist((): LockScreenLyricsStore => ({ enabled: true }), { name: 'workers-music-player-lock-screen-lyrics' }));

const setLockScreenLyrics = (enabled: boolean) => useLockScreenLyricsStore.setState({ enabled });

export const lockScreenLyricsEnabled = () => useLockScreenLyricsStore.getState().enabled;

export const subscribeLockScreenLyrics = (notify: () => void) => useLockScreenLyricsStore.subscribe(notify);

export function useLockScreenLyrics(): readonly [enabled: boolean, setEnabled: (enabled: boolean) => void] {
	return [useLockScreenLyricsStore((state) => state.enabled), setLockScreenLyrics];
}
