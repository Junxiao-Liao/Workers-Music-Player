import { defaultShouldDehydrateQuery, MutationCache, QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { del, get, set } from 'idb-keyval';
import { isApiError, isAuthError, type SessionDto } from '../api/client';
import { clearSessionSnapshot, isSessionSnapshot, readSessionSnapshot, sessionQueryKey, writeSessionSnapshot } from './session-snapshot';

const cacheDurationMs = 1000 * 60 * 60 * 24 * 7;

type InfiniteQueryData = {
	pages: unknown[];
	pageParams: unknown[];
};

const undefinedPageParam = { type: 'workers-music-player-undefined-page-param' } as const;

const isInfiniteQueryData = (data: unknown): data is InfiniteQueryData =>
	Boolean(
		data &&
		typeof data === 'object' &&
		'pages' in data &&
		'pageParams' in data &&
		Array.isArray((data as InfiniteQueryData).pages) &&
		Array.isArray((data as InfiniteQueryData).pageParams)
	);

const serializePageParams = (data: unknown) => {
	if (!isInfiniteQueryData(data)) return data;
	return {
		...data,
		pageParams: data.pageParams.map((pageParam) => pageParam === undefined ? undefinedPageParam : pageParam)
	};
};

const deserializePageParams = (data: unknown) => {
	if (!isInfiniteQueryData(data)) return data;
	return {
		...data,
		pageParams: data.pageParams.map((pageParam) =>
			pageParam === null || (typeof pageParam === 'object' && pageParam !== null && 'type' in pageParam && pageParam.type === undefinedPageParam.type)
				? undefined
				: pageParam
		)
	};
};

const indexedDbStorage = {
	getItem: async (key: string) => (await get<string>(key)) ?? null,
	setItem: async (key: string, value: string) => {
		await set(key, value);
	},
	removeItem: async (key: string) => {
		await del(key);
	}
};

const settledStatuses: ReadonlySet<number> = new Set([403, 404]);

const isSettled = (error: unknown) => isApiError(error) && settledStatuses.has(error.status);

const lostAccessCodes: ReadonlySet<string> = new Set(['tenant_not_found', 'tenant_forbidden', 'insufficient_role', 'track_not_found']);

const recheckAccess = (error: unknown) => {
	if (isApiError(error) && lostAccessCodes.has(error.code)) void recheckSession();
};

const maxRetries = 3;

export const queryClient = new QueryClient({
	mutationCache: new MutationCache({ onError: recheckAccess }),
	defaultOptions: {
		queries: {
			staleTime: 30_000,
			gcTime: cacheDurationMs,
			refetchOnWindowFocus: false,
			retry: (failures, error) => !isSettled(error) && failures < maxRetries
		}
	}
});

export const recheckSession = () => queryClient.invalidateQueries({ queryKey: [sessionQueryKey] }, { cancelRefetch: false });

const libraryCachePersister = createAsyncStoragePersister({
	storage: indexedDbStorage,
	key: 'workers-music-player-library-cache',
	throttleTime: 750
});

const persistedSession = readSessionSnapshot();

if (persistedSession) queryClient.setQueryData([sessionQueryKey], persistedSession, { updatedAt: 0 });

const libraryIdsOf = ({ tenants }: SessionDto): string => tenants.map(({ tenantId }) => tenantId).sort().join();

let knownLibraryIds = persistedSession && libraryIdsOf(persistedSession);

function followLibraries(session: SessionDto) {
	const libraryIds = libraryIdsOf(session);
	const changed = knownLibraryIds !== undefined && knownLibraryIds !== libraryIds;
	knownLibraryIds = libraryIds;
	if (changed) void queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== sessionQueryKey });
}

queryClient.getQueryCache().subscribe((event) => {
	if (event.query.queryKey[0] !== sessionQueryKey) {
		if (event.type === 'updated' && event.action.type === 'error') recheckAccess(event.action.error);
		return;
	}
	if (event.type === 'removed') {
		knownLibraryIds = undefined;
		clearSessionSnapshot();
		return;
	}
	if (event.type !== 'updated') return;
	if (event.action.type === 'success' && isSessionSnapshot(event.query.state.data)) {
		writeSessionSnapshot(event.query.state.data);
		followLibraries(event.query.state.data);
	}
	if (event.action.type === 'error' && isAuthError(event.action.error)) clearSessionSnapshot();
});

export const clearPersistedQueryCache = () => libraryCachePersister.removeClient();

export const queryPersistence = {
	persister: libraryCachePersister,
	maxAge: cacheDurationMs,
	buster: 'library-cache-v7',
	dehydrateOptions: {
		serializeData: serializePageParams,
		shouldDehydrateQuery: (query: Parameters<typeof defaultShouldDehydrateQuery>[0]) => query.meta?.['persist'] === 'library' && query.state.data !== undefined
	},
	hydrateOptions: {
		defaultOptions: {
			deserializeData: deserializePageParams
		}
	}
};
