import type { TrackDto } from '../../api/client';
import { fileStem } from './file-intake';

const songs = new Map<string, TrackDto>();

const keyOf = (libraryId: string, stem: string) => `${libraryId}/${stem}`;

const keysOf = (songId: string) => [...songs].flatMap(([key, { id }]) => (id === songId ? [key] : []));

export const rememberLanded = (libraryId: string, file: File, song: TrackDto) => void songs.set(keyOf(libraryId, fileStem(file)), song);

export const landedWithStem = (libraryId: string, stem: string): TrackDto | undefined => songs.get(keyOf(libraryId, stem));

export const amendLandedFile = (song: TrackDto) => keysOf(song.id).forEach((key) => songs.set(key, song));

export const forgetLanded = (songId: string) => keysOf(songId).forEach((key) => songs.delete(key));

export const forgetAllLanded = () => songs.clear();
