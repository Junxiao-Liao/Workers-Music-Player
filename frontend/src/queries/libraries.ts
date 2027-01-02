import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, parseApiResponse, type AddedSongsDto, type LibraryDto, type LibraryListResult } from '../api/client';

export const libraryKeys = {
	all: ['libraries'] as const,
	list: (q: string) => ['libraries', 'list', q] as const,
	detail: (id: string) => ['libraries', 'detail', id] as const
};

const changedByCopies: readonly (readonly string[])[] = [libraryKeys.all, ['tracks'], ['artists'], ['home'], ['search']];

const songsPerRequest = 1000;

type SongsForLibrary = { libraryId: string; songIds: readonly string[] };

type AddedCounts = Pick<AddedSongsDto, 'added' | 'alreadyPresent'>;

export function useLibrariesQuery(q = '') {
	return useQuery({
		queryKey: libraryKeys.list(q),
		queryFn: async () => parseApiResponse<LibraryListResult>(await api.libraries.$get({ query: { q: q || undefined } })),
		placeholderData: keepPreviousData
	});
}

export function useLibraryQuery(id: string) {
	return useQuery({
		queryKey: libraryKeys.detail(id),
		queryFn: async () => parseApiResponse<LibraryDto>(await api.libraries[':libraryId'].$get({ param: { libraryId: id } }))
	});
}

const batchesOf = (songIds: readonly string[]): readonly string[][] =>
	Array.from({ length: Math.ceil(songIds.length / songsPerRequest) }, (_, index) => songIds.slice(index * songsPerRequest, (index + 1) * songsPerRequest));

const addBatch = async (libraryId: string, trackIds: string[]): Promise<AddedCounts> =>
	parseApiResponse<AddedSongsDto>(await api.libraries[':libraryId'].songs.$post({ param: { libraryId }, json: { trackIds } }));

const addSongs = ({ libraryId, songIds }: SongsForLibrary): Promise<AddedCounts> =>
	batchesOf(songIds).reduce<Promise<AddedCounts>>(
		async (earlier, trackIds) => {
			const total = await earlier;
			const { added, alreadyPresent } = await addBatch(libraryId, trackIds);
			return { added: total.added + added, alreadyPresent: total.alreadyPresent + alreadyPresent };
		},
		Promise.resolve({ added: 0, alreadyPresent: 0 })
	);

export function useAddSongsToLibraryMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: addSongs,
		onSettled: () => {
			for (const queryKey of changedByCopies) void queryClient.invalidateQueries({ queryKey });
		}
	});
}
