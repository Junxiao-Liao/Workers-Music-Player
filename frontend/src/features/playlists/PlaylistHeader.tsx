import type { PlaylistDetailDto, TrackDto } from '../../api/client';
import { CollectionHeader } from '../../components/navigation/CollectionHeader';
import { formatDuration } from '../../components/player/format';
import { useTranslation } from '../../i18n/useTranslation';
import { Button, IconButton, Menu, Numeric, phoneQuery, useMediaQuery } from '../../ui';
import { AddGlyph, DeleteGlyph, EditGlyph, MoreGlyph, PlayGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { usePlayAll } from '../songs/useSongPlayback';
import { PlaylistCover } from './cover/PlaylistCover';

type PlaylistHeaderProps = {
	playlist: PlaylistDetailDto;
	songs: readonly TrackDto[] | null;
	editable: boolean;
	onAddSongs: () => void;
	onEdit: () => void;
	onDelete: () => void;
};

export function PlaylistHeader({ playlist, songs, editable, onAddSongs, onEdit, onDelete }: PlaylistHeaderProps) {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const { play, shuffle } = usePlayAll(songs ?? []);
	const count = songs?.length ?? playlist.trackCount;
	const empty = count === 0;
	const totalMs = songs?.reduce((sum, song) => sum + (song.durationMs ?? 0), 0);
	return (
		<CollectionHeader
			cover={<PlaylistCover playlist={playlist} />}
			title={playlist.name}
			description={playlist.description}
			facts={
				<>
					<span>{t('songs_count', { count })}</span>
					{empty || totalMs === undefined ? null : <Numeric>{formatDuration(totalMs)}</Numeric>}
				</>
			}
			actions={
				<>
					{empty ? null : (
						<>
							<Button variant="primary" icon={PlayGlyph} disabled={!songs} onClick={play}>
								{t('player_play')}
							</Button>
							<Button icon={ShuffleGlyph} disabled={!songs} onClick={shuffle}>
								{t('player_shuffle')}
							</Button>
						</>
					)}
					{editable && phone && !empty ? <IconButton label={t('playlist_add_songs')} icon={AddGlyph} onClick={onAddSongs} /> : null}
					{editable && (!phone || empty) ? (
						<Button icon={AddGlyph} variant={empty ? 'primary' : 'secondary'} onClick={onAddSongs}>
							{t('playlist_add_songs')}
						</Button>
					) : null}
					{editable ? (
						<Menu
							trigger={<IconButton label={t('playlist_options')} icon={MoreGlyph} />}
							groups={[
								[{ label: t('playlist_edit_title'), icon: EditGlyph, onSelect: onEdit }],
								[{ label: t('playlist_edit_delete'), icon: DeleteGlyph, danger: true, onSelect: onDelete }]
							]}
						/>
					) : null}
				</>
			}
		/>
	);
}
