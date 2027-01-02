import { create } from 'zustand';
import type { TrackDto } from '../../api/client';
import { isFailed, isUnderway, type Upload } from './upload.type';

type UploadStore = {
	uploads: readonly Upload[];
};

export const useUploadStore = create<UploadStore>()(() => ({ uploads: [] }));

const setUploads = (change: (uploads: readonly Upload[]) => readonly Upload[]) =>
	useUploadStore.setState(({ uploads }) => ({ uploads: change(uploads) }));

export const appendUploads = (added: readonly Upload[]) => setUploads((uploads) => [...uploads, ...added]);

export const dropUploads = (unwanted: (upload: Upload) => boolean) => setUploads((uploads) => uploads.filter((upload) => !unwanted(upload)));

export const changeUploads = (affected: (upload: Upload) => boolean, change: (upload: Upload) => Partial<Upload>) =>
	setUploads((uploads) => uploads.map((upload) => (affected(upload) ? { ...upload, ...change(upload) } : upload)));

export type UploadChange = Partial<Upload> | ((upload: Upload) => Partial<Upload>);

export const changeUpload = (id: string, change: UploadChange) =>
	changeUploads(
		(upload) => upload.id === id,
		(upload) => (typeof change === 'function' ? change(upload) : change)
	);

const showsSong = ({ stage }: Upload, id: string) => stage.kind === 'landed' && stage.song.id === id;

export const amendLandedSong = (song: TrackDto) =>
	changeUploads(
		(upload) => showsSong(upload, song.id),
		({ stage }) => (stage.kind === 'landed' ? { stage: { ...stage, song } } : {})
	);

export const dropLandedSong = (id: string) => dropUploads((upload) => showsSong(upload, id));

export const uploadById = (id: string): Upload | undefined => useUploadStore.getState().uploads.find((upload) => upload.id === id);

export type UploadScope = string | undefined;

export const isWithin = (scope: UploadScope) => ({ libraryId }: Upload): boolean => scope === undefined || libraryId === scope;

export const uploadsIn = (scope: UploadScope) => ({ uploads }: UploadStore): readonly Upload[] => uploads.filter(isWithin(scope));

export type UploadNews = { kind: 'adding' | 'failed'; count: number };

export const underwayCount = ({ uploads }: UploadStore): number => uploads.filter(isUnderway).length;
export const failedCount = ({ uploads }: UploadStore): number => uploads.filter(isFailed).length;
