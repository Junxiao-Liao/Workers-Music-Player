import { translate } from '../../i18n';
import { showToast } from '../../ui';
import type { ChosenFiles } from './chosen-files';
import { sortFiles } from './file-intake';
import { attachLyrics } from './late-lyrics';
import { addSongs } from './uploads';

const refuse = (message: string) => showToast(message, { tone: 'error' });

export async function takeFiles(libraryId: string, { files, fromFolder }: ChosenFiles): Promise<void> {
	const { songs, looseLyrics, unsupported } = await sortFiles(files);
	addSongs(libraryId, songs);
	const [name] = attachLyrics(libraryId, looseLyrics);
	if (name) refuse(translate('upload_lyrics_unmatched', { name }));
	else if (unsupported > 0 && songs.length + looseLyrics.length === 0) refuse(translate('upload_error_unsupported'));
	else if (unsupported > 0 && !fromFolder) refuse(translate('upload_skipped', { count: unsupported }));
}
