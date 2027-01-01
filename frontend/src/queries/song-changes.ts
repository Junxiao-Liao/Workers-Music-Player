import type { TrackDto } from '../api/client';

export type SongChange = { kind: 'saved'; song: TrackDto } | { kind: 'deleted'; songId: string };

const listeners = new Set<(change: SongChange) => void>();

export const announceSongChange = (change: SongChange) => listeners.forEach((notify) => notify(change));

export const onSongChange = (notify: (change: SongChange) => void) => void listeners.add(notify);
