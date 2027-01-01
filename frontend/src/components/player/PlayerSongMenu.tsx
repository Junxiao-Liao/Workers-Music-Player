import type { TrackDto } from '../../api/client';
import { SongMenu } from '../../features/songs/SongMenu';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { PurgeGlyph } from '../../ui/icon/glyphs';
import { hasUpcoming } from './queue-view';
import { useClearQueue } from './useClearQueue';

export function PlayerSongMenu({ song }: { song: TrackDto }) {
	const { t } = useTranslation();
	const upcoming = usePlayerStore(hasUpcoming);
	const clear = useClearQueue();
	return <SongMenu song={song} extra={upcoming ? [] : [{ label: t('queue_clear_all'), icon: PurgeGlyph, onSelect: clear }]} />;
}
