import { create } from 'zustand';
import type { Upload } from './upload.type';

type UploadStore = {
	libraryId: string | null;
	uploads: readonly Upload[];
	editedId: string | null;
};

export const useUploadStore = create<UploadStore>()(() => ({ libraryId: null, uploads: [], editedId: null }));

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

export const editUploadWithId = (editedId: string | null) => useUploadStore.setState({ editedId });

export const uploadById = (id: string): Upload | undefined => useUploadStore.getState().uploads.find((upload) => upload.id === id);

export const uploadsHere = ({ libraryId, uploads }: Pick<UploadStore, 'libraryId' | 'uploads'>): readonly Upload[] => uploads.filter((upload) => upload.libraryId === libraryId);
