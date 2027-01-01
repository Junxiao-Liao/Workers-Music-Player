import { useState } from 'react';
import { formatBytes } from '../../../domain/byte-size';
import { useTranslation } from '../../../i18n/useTranslation';
import { useDeleteSongForGoodMutation, type LargeSong } from '../../../queries/admin-storage';
import { IconButton, ListRow, Numeric } from '../../../ui';
import { DeleteGlyph } from '../../../ui/icon/glyphs';
import { DeleteForGoodDialog } from './DeleteForGoodDialog';
import { StoredSongArtwork } from './StoredSongArtwork';

export function LargeSongRow({ song }: { song: LargeSong }) {
	const { t } = useTranslation();
	const [confirming, setConfirming] = useState(false);
	return (
		<>
			<ListRow
				start={<StoredSongArtwork song={song} />}
				title={song.title}
				subtitle={[song.artistNames.join(', '), song.library.name].filter(Boolean).join(' · ')}
				end={
					<>
						<Numeric>{formatBytes(song.sizeBytes)}</Numeric>
						<IconButton label={t('storage_delete_for_good')} icon={DeleteGlyph} onClick={() => setConfirming(true)} />
					</>
				}
			/>
			<DeleteForGoodDialog song={song} remove={useDeleteSongForGoodMutation()} open={confirming} onOpenChange={setConfirming} />
		</>
	);
}
