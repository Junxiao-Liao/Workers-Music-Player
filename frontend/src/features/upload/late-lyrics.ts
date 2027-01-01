import type { TrackDto } from '../../api/client';
import { translate } from '../../i18n';
import { changeSongLyrics } from '../../queries/trackMutations';
import { showToast } from '../../ui';
import { fileStem, type LooseLyrics } from './file-intake';
import { landedWithStem } from './landed-files';
import { changeUpload, uploadsHere, useUploadStore } from './upload-store';
import { isLanded, isUnusable, type Upload } from './upload.type';

type Attached = { title: string; saved: Promise<unknown> };

const attachTo = ({ id, file, details }: Upload, lyrics: string): Attached => {
	changeUpload(id, { lyricsFile: lyrics, details: details && { ...details, lyrics } });
	return { title: details?.title ?? file.name, saved: Promise.resolve() };
};

const saveTo = (song: TrackDto, lyrics: string): Attached => ({ title: song.title, saved: changeSongLyrics(song, lyrics) });

const attach = (libraryId: string, { stem, lyrics }: LooseLyrics): readonly Attached[] => {
	const open = uploadsHere(useUploadStore.getState()).filter((upload) => !isLanded(upload) && !isUnusable(upload) && fileStem(upload.file) === stem);
	if (open.length > 0) return open.map((upload) => attachTo(upload, lyrics));
	const song = landedWithStem(libraryId, stem);
	return song ? [saveTo(song, lyrics)] : [];
};

const reportUnsaved = () => showToast(translate('edit_track_error_generic'), { tone: 'error' });

export const saveLateLyrics = (song: TrackDto, lyrics: string) => void changeSongLyrics(song, lyrics).catch(reportUnsaved);

const report = async (attached: readonly Attached[]) => {
	const results = await Promise.allSettled(attached.map(({ saved }) => saved));
	if (results.some(({ status }) => status === 'rejected')) reportUnsaved();
	else showToast(translate('upload_lyrics_attached', { count: attached.length, title: attached[0]?.title ?? '' }));
};

export function attachLyrics(loose: readonly LooseLyrics[]): readonly string[] {
	const { libraryId } = useUploadStore.getState();
	if (!libraryId) return [];
	const outcomes = loose.map((entry) => ({ entry, attached: attach(libraryId, entry) }));
	const attached = outcomes.flatMap((outcome) => outcome.attached);
	if (attached.length > 0) void report(attached);
	return outcomes.filter((outcome) => outcome.attached.length === 0).map(({ entry }) => entry.fileName);
}

export function lyricsLeftToSave({ lyricsFile, stage }: Upload, sentLyrics: string | null): string | null {
	if (stage.kind !== 'landed' || lyricsFile === null) return null;
	const missing = stage.found ? stage.song.lyricsStatus === 'none' : lyricsFile !== sentLyrics;
	return missing ? lyricsFile : null;
}
