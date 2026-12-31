import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBytes } from '../../../domain/byte-size';
import { useDeleteSongForGoodMutation, type LargeSong } from '../../../queries/admin-storage';
import { IconButton, ListRow, Numeric } from '../../../ui';
import { PurgeGlyph } from '../../../ui/icon/glyphs';
import { DeleteForGoodDialog } from './DeleteForGoodDialog';

export function LargeSongRow({ song }: { song: LargeSong }) {
	const { t } = useTranslation();
	const [confirming, setConfirming] = useState(false);
	return (
		<>
			<ListRow
				title={song.title}
				subtitle={[song.artistNames.join(', '), song.library.name].filter(Boolean).join(' · ')}
				end={
					<>
						<Numeric>{formatBytes(song.sizeBytes)}</Numeric>
						<IconButton label={t('storage_delete_for_good')} icon={PurgeGlyph} onClick={() => setConfirming(true)} />
					</>
				}
			/>
			<DeleteForGoodDialog song={song} remove={useDeleteSongForGoodMutation()} open={confirming} onOpenChange={setConfirming} />
		</>
	);
}
