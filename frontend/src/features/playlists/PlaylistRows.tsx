import { useTranslation } from 'react-i18next';
import type { PlaylistDto } from '../../api/client';
import { formatDuration } from '../../components/player/format';
import { Artwork, List, ListRow, Numeric } from '../../ui';

export function PlaylistRows({ playlists }: { playlists: readonly PlaylistDto[] }) {
	const { t } = useTranslation();
	return (
		<List label={t('playlists_title')}>
			{playlists.map((playlist) => (
				<ListRow
					key={playlist.id}
					start={<Artwork name={playlist.name} size={40} />}
					title={playlist.name}
					subtitle={t('songs_count', { count: playlist.trackCount })}
					end={<Numeric>{formatDuration(playlist.totalDurationMs)}</Numeric>}
					to={`/playlists/${playlist.id}`}
				/>
			))}
		</List>
	);
}
