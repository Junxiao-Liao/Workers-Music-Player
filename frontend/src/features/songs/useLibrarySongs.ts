import { useEffect, useMemo } from 'react';
import type { TrackDto } from '../../api/client';
import { useTracksInfiniteQuery, type TrackSort } from '../../queries/tracks';

const pageDelayMs = 80;

function distinct(songs: readonly TrackDto[]): readonly TrackDto[] {
	return Array.from(new Map(songs.map((song) => [song.id, song])).values());
}

export function useLibrarySongs({ q, sort }: { q: string; sort: TrackSort }) {
	const query = useTracksInfiniteQuery({ q, sort, persistent: true });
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
