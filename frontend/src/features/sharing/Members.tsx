import { useTranslation } from '../../i18n/useTranslation';
import { useMembersQuery } from '../../queries/members';
import { useSessionQuery } from '../../queries/session';
import { ErrorLine, List, SkeletonRows } from '../../ui';
import { MemberRow } from './MemberRow';

export function Members({ libraryId, libraryName, onControlLost }: { libraryId: string; libraryName: string; onControlLost: () => void }) {
	const { t } = useTranslation();
	const user = useSessionQuery().data?.user;
	const members = useMembersQuery(libraryId);
	if (members.isPending) return <SkeletonRows count={3} />;
	if (members.isError) return <ErrorLine message={t('state_error')} onRetry={() => void members.refetch()} />;
	const owners = members.data.filter((member) => member.role === 'owner').length;
	return (
		<List label={t('library_access')}>
			{members.data.map((member) => (
				<MemberRow
					key={member.userId}
					member={member}
					libraryId={libraryId}
					libraryName={libraryName}
					locked={member.role === 'owner' && owners === 1}
					own={member.userId === user?.id}
					losesControl={member.userId === user?.id && !user.isAdmin}
					onControlLost={onControlLost}
				/>
			))}
		</List>
	);
}
