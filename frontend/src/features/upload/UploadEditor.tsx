import { useState } from 'react';
import type { SongDetails } from '../../domain/song-details';
import type { CoverChange } from '../../queries/trackMutations';
import { SongForm } from '../tracks/SongForm';
import { useObjectUrl } from '../tracks/useObjectUrl';
import { uploadById } from './upload-store';
import type { UploadCover } from './upload.type';
import { editUpload } from './uploads';

const changedCover = (current: UploadCover | null, change: CoverChange): UploadCover | null => {
	if (change.kind === 'same') return current;
	return change.kind === 'new' ? { image: change.image, chosen: true } : null;
};

export function UploadEditor({ id, onClose }: { id: string; onClose: () => void }) {
	const [upload] = useState(() => uploadById(id));
	const coverUrl = useObjectUrl(upload?.cover?.image ?? null);
	if (!upload?.details) return null;
	const save = (details: SongDetails, cover: CoverChange) => {
		editUpload(id, details, changedCover(upload.cover, cover), cover.kind === 'none' || (cover.kind === 'same' && upload.coverRemoved));
		onClose();
	};
	return <SongForm details={upload.details} coverUrl={coverUrl} onSave={save} onClose={onClose} />;
}
