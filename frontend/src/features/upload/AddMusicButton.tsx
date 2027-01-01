import { canEdit } from '../../domain/permissions';
import { useLibraryAccess } from '../../hooks/useLibraryAccess';
import { useTranslation } from '../../i18n/useTranslation';
import { FileButton, phoneQuery, useMediaQuery } from '../../ui';
import { AddGlyph } from '../../ui/icon/glyphs';
import { noteFilesWanted } from './files-wanted';
import { useAddMusic } from './useAddMusic';

const acceptedFiles = 'audio/*,.mp3,.m4a,.aac,.flac,.wav,.ogg,.opus,.webm,.mka,.lrc';

export function AddMusicButton({ look }: { look: 'primary' | 'tool' }) {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const addMusic = useAddMusic();
	const compact = look === 'tool' && phone;
	if (!canEdit(useLibraryAccess())) return null;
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
