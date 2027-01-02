import { formatDuration } from '../../components/player/format';
import type { TrackDto } from '../../api/client';
import type { Translation } from '../../i18n/translation';
import type { TrackSortField } from '../../queries/tracks';
import type { SortableColumn, TableColumns } from '../../ui';
import { addedDate } from './added-date';
import { ArtistLinks } from './ArtistLinks';
import { LibraryLink } from './LibraryLink';
import { SongMenu } from './SongMenu';
import { sortOptions } from './song-sort';

type SongColumn = SortableColumn<TrackDto, TrackSortField>;

type ColumnChoice = { showArtist: boolean; showLibrary: boolean; added: boolean };

type PlacedColumn = { column: SongColumn; regular: string | null; wide: string };

const widthsAt = (columns: readonly PlacedColumn[], size: 'regular' | 'wide') => columns.flatMap((placed) => placed[size] ?? []).join(' ');

export function songColumns(
	{ t, language }: Translation,
	renderTitle: SongColumn['render'],
	{ showArtist, showLibrary, added }: ColumnChoice
): { columnDefs: readonly SongColumn[]; columns: TableColumns } {
	const sort = sortOptions(t);
	const title: PlacedColumn = {
		column: { key: 'title', ...sort.title, besideArtwork: true, rawCell: true, render: renderTitle },
		regular: 'minmax(0, 5fr)',
		wide: 'minmax(0, 6fr)'
	};
	const artist: PlacedColumn = {
		column: { key: 'artist', ...sort.artist, from: 'regular', render: (song) => <ArtistLinks artists={song.artists} /> },
		regular: 'minmax(0, 3fr)',
		wide: 'minmax(0, 4fr)'
	};
	const album: PlacedColumn = {
		column: { key: 'album', ...sort.album, from: 'regular', render: (song) => song.album },
		regular: 'minmax(0, 3fr)',
		wide: 'minmax(0, 4fr)'
	};
	const library: PlacedColumn = {
		column: { key: 'library', ...sort.library, from: 'regular', render: (song) => <LibraryLink song={song} /> },
		regular: 'minmax(0, 2fr)',
		wide: 'minmax(0, 3fr)'
	};
	const addedOn: PlacedColumn = {
		column: { key: 'createdAt', ...sort.createdAt, from: showLibrary ? 'wide' : 'regular', render: (song) => addedDate(song.createdAt, language) },
		regular: showLibrary ? null : '92px',
		wide: '104px'
	};
	const duration: PlacedColumn = {
		column: { key: 'durationMs', ...sort.durationMs, from: 'regular', align: 'end', numeric: true, render: (song) => formatDuration(song.durationMs) },
		regular: '48px',
		wide: '52px'
	};
	const actions: PlacedColumn = {
		column: { key: 'actions', ariaLabel: t('track_actions_more'), controls: true, align: 'end', render: (song) => <SongMenu song={song} /> },
		regular: 'var(--ui-control-sm)',
		wide: 'var(--ui-control-sm)'
	};
	const shown = [title, ...(showArtist ? [artist] : []), album, ...(showLibrary ? [library] : []), ...(added ? [addedOn] : []), duration, actions];
	return {
		columnDefs: shown.map(({ column }) => column),
		columns: { compact: 'minmax(0, 1fr) auto', regular: widthsAt(shown, 'regular'), wide: widthsAt(shown, 'wide') }
	};
}
