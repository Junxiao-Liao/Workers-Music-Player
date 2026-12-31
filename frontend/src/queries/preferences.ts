import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, parseApiResponse, type PreferencesDto, type SessionDto } from '../api/client';
import { sessionKeys } from './session';

export type PreferenceChange = Partial<Pick<PreferencesDto, 'language' | 'theme' | 'autoPlayNext' | 'defaultLibrarySort'>>;

const preferencesKey = ['preferences'] as const;

const pick = (preferences: PreferencesDto, change: PreferenceChange): PreferenceChange =>
	Object.fromEntries(Object.keys(change).map((name) => [name, preferences[name as keyof PreferenceChange]]));

export function useChangePreferenceMutation() {
	const queryClient = useQueryClient();
	const apply = (change: PreferenceChange) =>
		queryClient.setQueryData<SessionDto>(sessionKeys.session, (session) =>
			session ? { ...session, preferences: { ...session.preferences, ...change } } : session
		);
	return useMutation({
		mutationKey: preferencesKey,
		scope: { id: preferencesKey[0] },
		networkMode: 'always',
		mutationFn: async (json: PreferenceChange) => parseApiResponse<PreferencesDto>(await api.me.preferences.$patch({ json })),
		onMutate: async (change) => {
			await queryClient.cancelQueries({ queryKey: sessionKeys.session });
			const preferences = queryClient.getQueryData<SessionDto>(sessionKeys.session)?.preferences;
			apply(change);
			return preferences ? pick(preferences, change) : {};
		},
		onError: (_error, _change, previous) => {
			apply(previous ?? {});
			if (queryClient.isMutating({ mutationKey: preferencesKey }) === 1) void queryClient.invalidateQueries({ queryKey: sessionKeys.session });
		}
	});
}
