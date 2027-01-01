import { useMemo } from 'react';
import type { PlaylistTrackDto } from '../../api/client';
import { formatDuration } from '../../components/player/format';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlaylistOrder } from '../../queries/playlists';
import {
	Cell,
	HeaderCell,
	phoneQuery,
	ReorderHandle,
	showToast,
	Table,
	TableHead,
	TableRow,
	TitleCell,
	useMediaQuery,
	useRowHeight,
	useRowReorder,
	useUndoToast,
	VirtualRows,
	windowScroller
} from '../../ui';
import { CloseGlyph } from '../../ui/icon/glyphs';
import { ArtistLinks } from '../songs/ArtistLinks';
import { SongArtwork } from '../songs/SongArtwork';
import { SongMenu } from '../songs/SongMenu';
import { songColumns } from '../songs/SongTable';
import { artistNames } from '../songs/song-text';
import { useRowArtSize } from '../songs/useRowArtSize';
import { useSongPlayback } from '../songs/useSongPlayback';
import styles from './playlist.module.css';

const editColumns = {
	compact: songColumns.compact,
	regular: `32px ${songColumns.regular}`,
	wide: `32px ${songColumns.wide}`
};

const coveredByChrome = { top: 88, bottom: 156 };

type PlaylistSongsProps = {
	playlistId: string;
	entries: readonly PlaylistTrackDto[];
	editable: boolean;
};

function PlaylistSongsHead({ editable }: { editable: boolean }) {
	const { t } = useTranslation();
	return (
		<TableHead>
			{editable ? <HeaderCell label={t('playlist_order')} /> : null}
			<HeaderCell besideArtwork>{t('track_field_title')}</HeaderCell>
			<HeaderCell from="regular">{t('track_field_album')}</HeaderCell>
			<HeaderCell from="regular" align="end">
				{t('song_duration')}
			</HeaderCell>
			<HeaderCell label={t('track_actions_more')} />
		</TableHead>
	);
}

export function PlaylistSongs({ playlistId, entries, editable }: PlaylistSongsProps) {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const artSize = useRowArtSize();
	const touch = useMediaQuery('(hover: none)');
	const rowHeight = useRowHeight();
	const undoable = useUndoToast();
	const order = usePlaylistOrder(playlistId);
	const { isCurrent, playing, toggle } = useSongPlayback();
	const songs = useMemo(() => entries.map((entry) => entry.track), [entries]);
	const scroller = useMemo(() => windowScroller(coveredByChrome), []);
	const report = () => showToast(t('edit_track_error_generic'), { tone: 'error' });
	const moveTo = (from: number, to: number) => {
		if (to >= 0 && to < entries.length) order.move(from, to).catch(report);
	};
	const { drag, handleProps } = useRowReorder({
		scroller,
		count: entries.length,
		rowHeight,
		onMove: (trackId, to) => moveTo(entries.findIndex((entry) => entry.trackId === trackId), to)
	});
	const remove = ({ trackId, track }: PlaylistTrackDto, index: number) => {
		order.remove(trackId).then(
			() => undoable(t('playlist_song_removed', { title: track.title }), () => void order.restore(trackId, index).catch(report)),
			report
		);
	};

	return (
		<div className={styles.songs}>
			<Table label={t('songs_title')} columns={editable ? editColumns : songColumns} rowCount={entries.length}>
				{phone ? null : <PlaylistSongsHead editable={editable} />}
				<VirtualRows
					items={entries}
					itemKey={(entry) => entry.trackId}
					drag={drag}
					renderRow={(entry, index) => {
						const song = entry.track;
						const current = isCurrent(song.id);
						const handle = (
							<ReorderHandle
								label={t('queue_move', { title: song.title })}
								onStep={(step) => moveTo(index, index + step)}
								{...handleProps(entry.trackId, index)}
							/>
						);
						return (
							<TableRow index={index} current={current}>
								{editable && !phone ? <Cell controls>{handle}</Cell> : null}
								<TitleCell
									artwork={<SongArtwork song={song} size={artSize} current={current} playing={playing} />}
									title={song.title}
									subtitle={touch ? artistNames(song) : <ArtistLinks artists={song.artists} />}
									onSelect={() => toggle(songs, index)}
								/>
								<Cell from="regular">{song.album}</Cell>
								<Cell from="regular" align="end" numeric>
									{formatDuration(song.durationMs)}
								</Cell>
								<Cell controls align="end">
									<SongMenu
										song={song}
										extra={editable ? [{ label: t('playlist_track_remove'), icon: CloseGlyph, onSelect: () => remove(entry, index) }] : []}
									/>
									{editable && phone ? handle : null}
								</Cell>
							</TableRow>
						);
					}}
				/>
			</Table>
		</div>
	);
}
