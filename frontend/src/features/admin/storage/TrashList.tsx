import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBytes } from '../../../domain/byte-size';
import { errorKeyOf } from '../../../domain/error-key';
import { daysUntil } from '../../../domain/moment';
import { useEmptySongMutation, useRestoreSongMutation, useTrashQuery, type TrashedSong } from '../../../queries/admin-storage';
import { Button, IconButton, ListRow, phoneQuery, showToast, useMediaQuery } from '../../../ui';
import { PurgeGlyph } from '../../../ui/icon/glyphs';
import { PagedList } from '../PagedList';
import { DeleteForGoodDialog } from './DeleteForGoodDialog';

function TrashRow({ song }: { song: TrashedSong }) {
	const { t } = useTranslation();
	const restore = useRestoreSongMutation();
	const phone = useMediaQuery(phoneQuery);
	const [confirming, setConfirming] = useState(false);
	const bringBack = () =>
		restore.mutateAsync(song.id).then(
			() => showToast(t('storage_restored_to', { title: song.title, name: song.library.name })),
			(error: unknown) => showToast(t(errorKeyOf(error)), { tone: 'error' })
		);
	return (
		<>
			<ListRow
				title={song.title}
				subtitle={[t('storage_days_left', { count: daysUntil(song.purgeAt) }), formatBytes(song.sizeBytes), song.library.name].join(' · ')}
				end={
					<>
						{song.library.isDeleted ? null : (
							<Button size="small" pending={restore.isPending} onClick={() => void bringBack()}>
								{t('storage_restore')}
							</Button>
						)}
						{phone ? (
							<IconButton label={t('storage_delete_now')} icon={PurgeGlyph} onClick={() => setConfirming(true)} />
						) : (
							<Button size="small" variant="danger" onClick={() => setConfirming(true)}>
								{t('storage_delete_now')}
							</Button>
						)}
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
		<PagedList label={t('storage_trash')} query={query} empty={t('storage_trash_empty')}>
			{(song) => <TrashRow key={song.id} song={song} />}
		</PagedList>
	);
}
