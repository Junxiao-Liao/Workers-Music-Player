import { useTranslation } from 'react-i18next';
import type { PlaylistDetailDto, TrackDto } from '../../api/client';
import { formatDuration } from '../../components/player/format';
import page from '../../styles/page.module.css';
import { Artwork, Button, IconButton, Menu, Numeric, phoneQuery, useMediaQuery } from '../../ui';
import { AddGlyph, DeleteGlyph, EditGlyph, MoreGlyph, PlayGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { usePlayAll } from '../songs/useSongPlayback';
import styles from './playlist.module.css';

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
		<div className={styles.header}>
			<Artwork name={playlist.name} size={phone ? 80 : 128} />
			<div className={styles.headerText}>
				<h1 className={page.title}>{playlist.name}</h1>
				{playlist.description ? <p className={styles.description}>{playlist.description}</p> : null}
				<div className={styles.facts}>
					<span>{t('songs_count', { count })}</span>
					{empty || totalMs === undefined ? null : <Numeric>{formatDuration(totalMs)}</Numeric>}
				</div>
			</div>
			<div className={styles.actions}>
				{empty ? null : (
					<>
						<Button variant="primary" iconFilled icon={PlayGlyph} disabled={!songs} onClick={play}>
							{t('player_play')}
						</Button>
						{phone ? (
							<IconButton label={t('player_shuffle')} icon={ShuffleGlyph} disabled={!songs} onClick={shuffle} />
						) : (
							<Button icon={ShuffleGlyph} disabled={!songs} onClick={shuffle}>
								{t('player_shuffle')}
							</Button>
						)}
					</>
				)}
				{editable ? (
					<>
						<Button icon={AddGlyph} variant={empty ? 'primary' : 'secondary'} onClick={onAddSongs}>
							{t('playlist_add_songs')}
						</Button>
						<Menu
							trigger={<IconButton label={t('playlist_options')} icon={MoreGlyph} />}
							groups={[
								[{ label: t('playlist_edit_title'), icon: EditGlyph, onSelect: onEdit }],
								[{ label: t('playlist_edit_delete'), icon: DeleteGlyph, danger: true, onSelect: onDelete }]
							]}
						/>
					</>
				) : null}
			</div>
		</div>
	);
}
