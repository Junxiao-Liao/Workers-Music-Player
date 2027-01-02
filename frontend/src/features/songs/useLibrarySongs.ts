import { useEffect, useMemo } from 'react';
import type { TrackDto } from '../../api/client';
import { useTracksInfiniteQuery } from '../../queries/tracks';
import { formatColumnSort } from '../../ui';
import type { SongSort } from './song-sort';

const pageDelayMs = 80;

function distinct(songs: readonly TrackDto[]): readonly TrackDto[] {
	return Array.from(new Map(songs.map((song) => [song.id, song])).values());
}

type SongChoice = { libraryId?: string; q: string; sort: SongSort };

export type LibrarySongs = {
	songs: readonly TrackDto[];
	complete: boolean;
	firstLoad: boolean;
	error: Error | null;
	retry: () => void;
};

export function useLibrarySongs({ libraryId, q, sort }: SongChoice): LibrarySongs {
	const query = useTracksInfiniteQuery({ libraryId, q, sort: formatColumnSort(sort), persistent: true });
	const { data, hasNextPage, isFetching, isError, fetchNextPage } = query;
	const songs = useMemo(() => distinct(data?.pages.flatMap((page) => page.items) ?? []), [data]);

	useEffect(() => {
		if (!hasNextPage || isFetching || isError) return undefined;
		const timer = window.setTimeout(() => void fetchNextPage(), pageDelayMs);
		return () => window.clearTimeout(timer);
	}, [hasNextPage, isFetching, isError, fetchNextPage]);

	return {
		songs,
		complete: query.isSuccess && !query.isPlaceholderData && !hasNextPage,
		firstLoad: query.isPending,
		error: query.error,
		retry: () => void query.refetch()
	};
}
