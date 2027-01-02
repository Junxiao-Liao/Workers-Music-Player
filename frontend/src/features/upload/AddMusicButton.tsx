import { canEditLibrary, hasAnyEditableLibrary } from '../../domain/permissions';
import { useSession } from '../../hooks/useSession';
import { useTranslation } from '../../i18n/useTranslation';
import { FileButton, phoneQuery, useMediaQuery } from '../../ui';
import { AddGlyph } from '../../ui/icon/glyphs';
import { noteFilesWanted } from './files-wanted';
import { useAddMusic } from './useAddMusic';

const acceptedFiles = 'audio/*,.mp3,.m4a,.aac,.flac,.wav,.ogg,.opus,.webm,.mka,.lrc';

export function AddMusicButton({ look, libraryId }: { look: 'primary' | 'tool'; libraryId?: string }) {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const session = useSession();
	const addMusic = useAddMusic(libraryId);
	const compact = look === 'tool' && phone;
	const editable = libraryId ? canEditLibrary(session, libraryId) : hasAnyEditableLibrary(session);
	if (!editable) return null;
	return (
		<FileButton
			multiple
			label={t('action_add_music')}
			accept={acceptedFiles}
			icon={AddGlyph}
			iconOnly={compact}
			variant={look === 'primary' ? 'primary' : compact ? 'ghost' : 'secondary'}
			onOpen={noteFilesWanted}
			onFiles={(files) => addMusic({ files, fromFolder: false })}
		/>
	);
}
