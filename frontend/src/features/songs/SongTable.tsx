import type { ReactNode, Ref } from 'react';
import type { TrackDto } from '../../api/client';
import { useTranslation } from '../../i18n/useTranslation';
import { DataTable, phoneQuery, TitleCell, useMediaQuery, type VirtualRowsHandle } from '../../ui';
import { ArtistLinks } from './ArtistLinks';
import { SongArtwork } from './SongArtwork';
import { songColumns } from './song-columns';
import type { SongSorting } from './song-sort';
import { artistNames } from './song-text';
import { useRowArtSize } from './useRowArtSize';
import { useSongPlayback } from './useSongPlayback';

type Artist = { id: string; name: string };

type SongTableProps = {
	songs: readonly TrackDto[];
	sorting?: SongSorting;
	added?: boolean;
	showLibrary?: boolean;
	artist?: Artist;
	stickyTop?: number;
	ref?: Ref<VirtualRowsHandle>;
};

const comparable = (name: string) => name.normalize('NFKC').trim().toLocaleLowerCase();

const isSoloBy = ({ id, name }: Artist) => (song: TrackDto) =>
	song.artists.every((other) => other.id === id || comparable(other.name) === comparable(name));

export function SongTable({ songs, sorting, added = false, showLibrary = false, artist, stickyTop = 0, ref }: SongTableProps) {
	const translation = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const touch = useMediaQuery('(hover: none)');
	const artSize = useRowArtSize();
	const { isCurrent, playing, toggle } = useSongPlayback();
	const solo = artist !== undefined && songs.every(isSoloBy(artist));
	const subtitleOf = (song: TrackDto): ReactNode => {
		if (!phone) return null;
		if (solo) return song.album;
		return touch ? artistNames(song) : <ArtistLinks artists={song.artists} />;
	};
	const renderTitle = (song: TrackDto, index: number) => (
		<TitleCell
			artwork={<SongArtwork song={song} size={artSize} current={isCurrent(song.id)} playing={playing} />}
			title={song.title}
			subtitle={subtitleOf(song)}
			onSelect={() => toggle(songs, index)}
		/>
	);
	return (
		<DataTable
			ref={ref}
			label={translation.t('songs_title')}
			{...songColumns(translation, renderTitle, { showArtist: !solo, showLibrary, added })}
			items={songs}
			itemKey={(song) => song.id}
			rowCurrent={(song) => isCurrent(song.id)}
			stickyTop={stickyTop}
			{...(sorting && { sorting })}
		/>
	);
}
