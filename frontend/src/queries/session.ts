import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, parseApiResponse, type SessionDto } from '../api/client';
import { clearPersistedQueryCache } from './query-client';
import { clearSessionSnapshot, sessionQueryKey } from './session-snapshot';

export const sessionKeys = {
	session: [sessionQueryKey] as const
};

const fetchSession = async () => parseApiResponse<SessionDto>(await api.auth.session.$get());

export function useSessionQuery() {
	return useQuery({
		queryKey: sessionKeys.session,
		queryFn: fetchSession,
		staleTime: 60_000,
		retry: false
	});
}

export function useSignoutMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async () => parseApiResponse<undefined>(await api.auth.signout.$post()),
		onSuccess: async () => {
			queryClient.clear();
			clearSessionSnapshot();
			await clearPersistedQueryCache();
		}
	});
}
