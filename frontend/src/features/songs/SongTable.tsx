import type { ReactNode, Ref } from 'react';
import type { TrackDto } from '../../api/client';
import { formatDuration } from '../../components/player/format';
import { useTranslation } from '../../i18n/useTranslation';
import type { TrackSort } from '../../queries/tracks';
import { Cell, HeaderCell, phoneQuery, Table, TableHead, TableRow, TitleCell, useMediaQuery, VirtualRows, type VirtualRowsHandle } from '../../ui';
import { addedDate } from './added-date';
import { ArtistLinks } from './ArtistLinks';
import { SongArtwork } from './SongArtwork';
import { SongMenu } from './SongMenu';
import { nextSort, sortDirection, type SongSortField } from './song-sort';
import { artistNames } from './song-text';
import { useRowArtSize } from './useRowArtSize';
import { useSongPlayback } from './useSongPlayback';

export const songColumns = {
	compact: 'minmax(0, 1fr) auto',
	regular: 'minmax(0, 6fr) minmax(0, 4fr) 48px var(--ui-control-sm)',
	wide: 'minmax(0, 6fr) minmax(0, 5fr) 52px var(--ui-control-sm)'
};

const columnsWithAdded = {
	compact: songColumns.compact,
	regular: 'minmax(0, 6fr) minmax(0, 4fr) 92px 48px var(--ui-control-sm)',
	wide: 'minmax(0, 6fr) minmax(0, 5fr) 104px 52px var(--ui-control-sm)'
};

export type SongSorting = {
	sort: TrackSort;
	onSort: (sort: TrackSort) => void;
};

type SongTableProps = {
	songs: readonly TrackDto[];
	sorting?: SongSorting;
	added?: boolean;
	artistId?: string;
	stickyTop?: number;
	ref?: Ref<VirtualRowsHandle>;
};

function SongTableHead({ sorting, added }: { sorting: SongSorting | undefined; added: boolean }) {
	const { t } = useTranslation();
	const sortOf = (field: SongSortField) =>
		sorting && {
			sort: {
				direction: sortDirection(sorting.sort, field),
				onSort: () => sorting.onSort(nextSort(sorting.sort, field))
			}
		};
	return (
		<TableHead>
			<HeaderCell besideArtwork {...sortOf('title')}>
				{t('track_field_title')}
			</HeaderCell>
			<HeaderCell from="regular" {...sortOf('album')}>
				{t('track_field_album')}
			</HeaderCell>
			{added ? (
				<HeaderCell from="regular" {...sortOf('createdAt')}>
					{t('song_added')}
				</HeaderCell>
			) : null}
			<HeaderCell from="regular" align="end" {...sortOf('durationMs')}>
				{t('song_duration')}
			</HeaderCell>
			<HeaderCell label={t('track_actions_more')} />
		</TableHead>
	);
}

type SongSubtitleProps = {
	song: TrackDto;
	artistId: string | undefined;
	phone: boolean;
	touch: boolean;
};

function songSubtitle({ song, artistId, phone, touch }: SongSubtitleProps): ReactNode {
	const onlyArtist = artistId !== undefined && song.artists.every((artist) => artist.id === artistId);
	if (onlyArtist) return phone ? song.album : null;
	return touch ? artistNames(song) : <ArtistLinks artists={song.artists} />;
}

export function SongTable({ songs, sorting, added = false, artistId, stickyTop = 0, ref }: SongTableProps) {
	const { t, language } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const artSize = useRowArtSize();
	const touch = useMediaQuery('(hover: none)');
	const { isCurrent, playing, toggle } = useSongPlayback();
	return (
		<Table label={t('songs_title')} columns={added ? columnsWithAdded : songColumns} rowCount={songs.length}>
			{phone ? null : <SongTableHead sorting={sorting} added={added} />}
			<VirtualRows
				ref={ref}
				items={songs}
				itemKey={(song) => song.id}
				stickyTop={stickyTop}
				renderRow={(song, index) => {
					const current = isCurrent(song.id);
					return (
						<TableRow index={index} current={current}>
							<TitleCell
								artwork={<SongArtwork song={song} size={artSize} current={current} playing={playing} />}
								title={song.title}
								subtitle={songSubtitle({ song, artistId, phone, touch })}
								onSelect={() => toggle(songs, index)}
							/>
							<Cell from="regular">{song.album}</Cell>
							{added ? <Cell from="regular">{addedDate(song.createdAt, language)}</Cell> : null}
							<Cell from="regular" align="end" numeric>
								{formatDuration(song.durationMs)}
							</Cell>
							<Cell controls align="end">
								<SongMenu song={song} />
							</Cell>
						</TableRow>
					);
				}}
			/>
		</Table>
	);
}
