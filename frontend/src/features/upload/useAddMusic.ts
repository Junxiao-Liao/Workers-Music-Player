import { editableLibraries } from '../../domain/permissions';
import { useSession } from '../../hooks/useSession';
import { openSongDialog } from '../songs/song-dialogs';
import type { ChosenFiles } from './chosen-files';
import { noteFilesWanted } from './files-wanted';
import { useStartUpload } from './useStartUpload';

export function useAddMusic(libraryId?: string): (chosen: ChosenFiles) => void {
	const libraries = editableLibraries(useSession());
	const start = useStartUpload();
	const [first, ...others] = libraries;
	const target = libraryId ?? (others.length === 0 ? first?.tenantId : undefined);
	return (chosen) => {
		if (chosen.files.length === 0) return;
		if (target) {
			start(target, chosen);
		} else if (first) {
			noteFilesWanted();
			openSongDialog({ kind: 'upload', chosen });
		}
	};
}
