import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, parseApiResponse, type SessionDto } from '../api/client';
import { clearPersistedQueryCache, queryClient } from './query-client';
import { clearSessionSnapshot, sessionQueryKey } from './session-snapshot';

export const sessionKeys = {
	session: [sessionQueryKey] as const
};

const opensSection = () => window.location.pathname.split('/').length === 2;

const isReload = () => performance.getEntriesByType('navigation').some((entry) => (entry as PerformanceNavigationTiming).type === 'reload');

let arriving = !isReload();

export const rejoinLastLibrary = () => {
	arriving = true;
	return queryClient.invalidateQueries({ queryKey: sessionKeys.session });
};

export function fetchSession() {
	const query = arriving && opensSection() ? { arriving: 'true' as const } : {};
	arriving = false;
	return api.auth.session.$get({ query }).then((response) => parseApiResponse<SessionDto>(response));
}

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

export function useSwitchTenantMutation() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (tenantId: string) =>
			parseApiResponse<SessionDto>(
				await api.auth['switch-tenant'].$post({
					json: { tenantId }
				})
			),
		onMutate: async () => {
			await queryClient.cancelQueries();
		},
		onSuccess: (session) => {
			queryClient.setQueryData(sessionKeys.session, session);
		}
	});
}
