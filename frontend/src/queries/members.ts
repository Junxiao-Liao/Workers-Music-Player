import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, parseApiResponse, type SessionDto } from '../api/client';
import { canShare, libraryAccess, type LibraryRole } from '../domain/permissions';
import { adminKeys } from './admin-keys';
import { sessionKeys } from './session';

const memberKeys = {
	list: (libraryId: string) => ['members', libraryId] as const
};

type MemberList = InferResponseType<(typeof api.libraries)[':libraryId']['members']['$get'], 200>;

export type LibraryMember = MemberList['items'][number];

export type MemberChange =
	| { kind: 'add'; username: string; role: LibraryRole }
	| { kind: 'access'; userId: string; role: LibraryRole }
	| { kind: 'remove'; userId: string };

const people = api.libraries[':libraryId'].members;

export function useMembersQuery(libraryId: string) {
	return useQuery({
		queryKey: memberKeys.list(libraryId),
		queryFn: async () => (await parseApiResponse<MemberList>(await people.$get({ param: { libraryId } }))).items
	});
}

async function changeMember(libraryId: string, change: MemberChange): Promise<void> {
	if (change.kind === 'add') {
		await parseApiResponse(await people.$post({ param: { libraryId }, json: { username: change.username, role: change.role } }));
		return;
	}
	const target = people[':userId'];
	const param = { libraryId, userId: change.userId };
	await parseApiResponse(change.kind === 'access' ? await target.$patch({ param, json: { role: change.role } }) : await target.$delete({ param }));
}

export function useMemberMutation(libraryId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (change: MemberChange) => changeMember(libraryId, change),
		onSuccess: async (_result, change) => {
			void queryClient.invalidateQueries({ queryKey: adminKeys.all });
			const readSession = () => queryClient.getQueryData<SessionDto>(sessionKeys.session);
			const own = change.kind !== 'add' && change.userId === readSession()?.user.id;
			if (own) await queryClient.invalidateQueries({ queryKey: sessionKeys.session });
			if (canShare(libraryAccess(readSession()))) await queryClient.invalidateQueries({ queryKey: memberKeys.list(libraryId) });
		}
	});
}
