import { useTracksInfiniteQuery } from '../../queries/tracks';

export function useLibraryIsEmpty(): boolean {
	const { data, isPlaceholderData } = useTracksInfiniteQuery({ q: '', sort: 'createdAt:desc', limit: 1 });
	return !isPlaceholderData && data?.pages[0]?.items.length === 0;
}
