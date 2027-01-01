import { useState } from 'react';
import { formatBytes } from '../../../domain/byte-size';
import { errorKeyOf } from '../../../domain/error-key';
import { daysUntil } from '../../../domain/moment';
import { useTranslation } from '../../../i18n/useTranslation';
import { useEmptySongMutation, useRestoreSongMutation, useTrashQuery, type TrashedSong } from '../../../queries/admin-storage';
import { Button, IconButton, showToast } from '../../../ui';
import { DeleteGlyph } from '../../../ui/icon/glyphs';
import { PagedList } from '../PagedList';
import { RecordRow } from '../RecordRow';
import { DeleteForGoodDialog } from './DeleteForGoodDialog';
import { StoredSongArtwork } from './StoredSongArtwork';

function TrashRow({ song }: { song: TrashedSong }) {
	const { t } = useTranslation();
	const restore = useRestoreSongMutation();
	const [confirming, setConfirming] = useState(false);
	const bringBack = () =>
		restore.mutateAsync(song.id).then(
			() => showToast(t('storage_restored_to', { title: song.title, name: song.library.name })),
			(error: unknown) => showToast(t(errorKeyOf(error)), { tone: 'error' })
		);
	return (
		<>
			<RecordRow
				start={<StoredSongArtwork song={song} />}
				title={song.title}
				facts={[t('storage_days_left', { count: daysUntil(song.purgeAt) }), formatBytes(song.sizeBytes), song.library.name]}
				end={
					<>
						{song.library.isDeleted ? null : (
							<Button size="small" pending={restore.isPending} onClick={() => void bringBack()}>
								{t('storage_restore')}
							</Button>
						)}
						<IconButton label={t('storage_delete_now')} icon={DeleteGlyph} onClick={() => setConfirming(true)} />
					</>
				}
			/>
			<DeleteForGoodDialog song={song} remove={useEmptySongMutation()} open={confirming} onOpenChange={setConfirming} />
		</>
	);
}

export function TrashList() {
	const { t } = useTranslation();
	const query = useTrashQuery();
	return (
		<PagedList label={t('storage_trash')} columns="40px minmax(0, 2fr) minmax(0, 0.7fr) minmax(0, 0.5fr) minmax(0, 1fr) 140px" query={query} empty={t('storage_trash_empty')} mark={DeleteGlyph}>
			{(song) => <TrashRow key={song.id} song={song} />}
		</PagedList>
	);
}
