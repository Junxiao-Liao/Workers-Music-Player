import { useTranslation } from 'react-i18next';
import { useActiveLibrary } from '../../hooks/useActiveLibrary';
import { useMembersQuery } from '../../queries/members';
import { useSessionQuery } from '../../queries/session';
import { Dialog, ErrorLine, List, SkeletonRows } from '../../ui';
import { AddMember } from './AddMember';
import { MemberRow } from './MemberRow';

export type ShareDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

function Members({ libraryId, libraryName, onControlLost }: { libraryId: string; libraryName: string; onControlLost: () => void }) {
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

export function ShareDialog({ open, onOpenChange }: ShareDialogProps) {
	const { t } = useTranslation();
	const { id, name } = useActiveLibrary();
	if (!id) return null;
	const libraryName = name ?? t('library_label');
	return (
		<Dialog open={open} onOpenChange={onOpenChange} title={t('share_title', { name: libraryName })}>
			<AddMember libraryId={id} />
			<Members libraryId={id} libraryName={libraryName} onControlLost={() => onOpenChange(false)} />
		</Dialog>
	);
}
